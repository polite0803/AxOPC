// SPDX-License-Identifier: AGPL-3.0-only

//! OPC 业务工作流种子化

use axagent_entities::workflow_template;
use axagent_harness::workflow_types::*;
use axagent_harness::util_fns::now_ts;
use sea_orm::DatabaseConnection;

mod seed_industries;
mod seed_production;
mod seed_extended;

pub use seed_industries::seed_industry_workflows;
pub use seed_production::seed_landing_page_workflow;
pub use seed_production::seed_startup_mvp_workflow;
pub use seed_extended::seed_all_workflows;

const OPC_TEMPLATE_VERSION: i32 = 1;

pub async fn ensure_opc_workflows_seeded(db: &DatabaseConnection) -> Result<(), String> {
    seed_industry_workflows(db).await?;
    seed_landing_page_workflow(db).await?;
    seed_startup_mvp_workflow(db).await?;
    seed_all_workflows(db).await?;
    tracing::info!("[opc-workflows] All workflows seeded");
    Ok(())
}

// ── OPC Tool 定义 ────────────────────────────────────────────────

pub(crate) fn opc_tool_defs() -> Vec<ToolDef> {
    vec![
        ToolDef { name: "OpcListInvoices".into(), description: Some("查询发票列表，按状态/客户/日期过滤".into()), parameters: None },
        ToolDef { name: "OpcCreateInvoice".into(), description: Some("创建发票，需客户ID和行项目".into()), parameters: None },
        ToolDef { name: "OpcTransitionInvoice".into(), description: Some("变更发票状态: draft→sent→paid→refunded".into()), parameters: None },
        ToolDef { name: "OpcListCustomers".into(), description: Some("查询客户列表".into()), parameters: None },
        ToolDef { name: "OpcCreateCustomer".into(), description: Some("创建客户记录".into()), parameters: None },
        ToolDef { name: "OpcListProjects".into(), description: Some("查询项目列表".into()), parameters: None },
        ToolDef { name: "OpcCreateProject".into(), description: Some("创建项目".into()), parameters: None },
        ToolDef { name: "OpcAddMilestone".into(), description: Some("为项目添加里程碑".into()), parameters: None },
        ToolDef { name: "OpcGetDashboard".into(), description: Some("运营概览: 收入/发票/项目/客户".into()), parameters: None },
        ToolDef { name: "OpcSendNotification".into(), description: Some("发送消息通知(Telegram/钉钉等)".into()), parameters: None },
        ToolDef { name: "OpcRecordKpi".into(), description: Some("记录 KPI 指标".into()), parameters: None },
        ToolDef { name: "OpcListKpis".into(), description: Some("查询 KPI 记录".into()), parameters: None },
        ToolDef { name: "OpcGetFinancialReport".into(), description: Some("财务报表(收入/利润/投资建议)".into()), parameters: None },
        ToolDef { name: "OpcSearchWiki".into(), description: Some("搜索 OPC Wiki 知识文档".into()), parameters: None },
    ]
}

// ── 节点构建辅助 ─────────────────────────────────────────────────

pub(crate) fn make_base(id: &str, title: &str, desc: &str, x: f64, y: f64) -> WorkflowNodeBase {
    WorkflowNodeBase {
        id: id.into(), title: title.into(), description: Some(desc.into()),
        position: Position { x, y },
        retry: RetryConfig::default(), timeout: Some(300), enabled: true,
        parent_id: None, compensation: None, continue_on_fail: false,
    }
}

pub(crate) fn default_agent_config(system_prompt: &str, profile_id: &str, tool_set: &[&str], tools: &[ToolDef]) -> AgentNodeConfig {
    let profile_tools: Vec<ToolDef> = tools.iter()
        .filter(|t| tool_set.contains(&t.name.as_str()))
        .cloned().collect();
    AgentNodeConfig {
        system_prompt: system_prompt.into(), context_sources: vec![],
        output_var: format!("{profile_id}_result"),
        model: None, temperature: None, max_tokens: None,
        tools: profile_tools,
        exposed_tools: tool_set.iter().map(|s| s.to_string()).collect(),
        output_mode: OutputMode::Json,
        agent_profile_id: Some(format!("opc-{profile_id}")),
        max_tool_rounds: Some(10), execution_mode: None,
        rag_source_ids: vec![], model_role: Some("opc-worker".to_string()),
        consistency_check: None,
        hallucination_guard: Some(axagent_harness::hallucination_guard::HallucinationGuardConfig {
            enabled: true, match_threshold: 0.4,
        }),
        input_mapping: std::collections::HashMap::new(),
    }
}

/// 将 WorkflowTemplateData 转为 ActiveModel 并写入
pub(crate) async fn upsert_template(
    db: &DatabaseConnection, data: WorkflowTemplateData,
) -> Result<(), String> {
    use axagent_entities::workflow_template;
    use sea_orm::*;

    let tags_json = serde_json::to_string(&data.tags).unwrap_or_default();
    let nodes_json = serde_json::to_string(&data.nodes).map_err(|e| format!("nodes json: {e}"))?;
    let edges_json = serde_json::to_string(&data.edges).map_err(|e| format!("edges json: {e}"))?;
    let vars_json = serde_json::to_string(&data.variables).unwrap_or_default();
    let tools_json = serde_json::to_string(&data.tool_defs).unwrap_or_default();
    let trigger_json = data.trigger_config.as_ref().and_then(|t| serde_json::to_string(t).ok());
    let input_json = data.input_schema.as_ref().and_then(|s| serde_json::to_string(s).ok());
    let output_json = data.output_schema.as_ref().and_then(|s| serde_json::to_string(s).ok());
    let error_json = data.error_config.as_ref().and_then(|e| serde_json::to_string(e).ok());

    let am = workflow_template::ActiveModel {
        id: Set(data.id.clone()),
        name: Set(data.name),
        description: Set(data.description),
        icon: Set(data.icon),
        tags: Set(Some(tags_json)),
        version: Set(data.version),
        is_preset: Set(data.is_preset),
        is_editable: Set(data.is_editable),
        is_public: Set(data.is_public),
        trigger_config: Set(trigger_json),
        nodes: Set(nodes_json),
        edges: Set(edges_json),
        input_schema: Set(input_json),
        output_schema: Set(output_json),
        variables: Set(Some(vars_json)),
        error_config: Set(error_json),
        composite_source: Set(None),
        tool_defs: Set(Some(tools_json)),
        created_at: Set(data.created_at),
        updated_at: Set(data.updated_at),
    };

    workflow_template::Entity::insert(am)
        .on_conflict(
            sea_query::OnConflict::column(workflow_template::Column::Id)
                .update_columns([
                    workflow_template::Column::Name,
                    workflow_template::Column::Description,
                    workflow_template::Column::Icon,
                    workflow_template::Column::Tags,
                    workflow_template::Column::Version,
                    workflow_template::Column::Nodes,
                    workflow_template::Column::Edges,
                    workflow_template::Column::InputSchema,
                    workflow_template::Column::OutputSchema,
                    workflow_template::Column::Variables,
                    workflow_template::Column::ErrorConfig,
                    workflow_template::Column::ToolDefs,
                    workflow_template::Column::UpdatedAt,
                ])
                .to_owned(),
        )
        .exec(db)
        .await
        .map_err(|e| format!("upsert template: {e}"))?;

    Ok(())
}

pub(crate) async fn check_template_version(db: &DatabaseConnection, id: &str, version: i32) -> Result<bool, String> {
    use sea_orm::EntityTrait;
    if let Ok(Some(existing)) = workflow_template::Entity::find_by_id(id).one(db).await {
        if existing.version >= version { return Ok(false); }
        tracing::info!("[opc-workflows] {} v{} → v{}", id, existing.version, version);
    }
    Ok(true)
}
