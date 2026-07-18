// SPDX-License-Identifier: AGPL-3.0-only

//! Personality 工具 — 委托给 `axagent_agent::personality::PersonalityManager`
//!
//! 本文件仅实现 `Tool` trait（供 LLM 调用），
//! 所有 SOUL.md / IDENTITY.md / USER.md 的读写逻辑均调用 agent crate 的权威实现，
//! 不再重复定义 `PERSONALITIES_DIR` / `SoulFrontmatter` / `parse_soul_md` 等。

use crate::{Tool, ToolCategory, ToolContext, ToolDomain, ToolError, ToolResult};
use async_trait::async_trait;
use axagent_agent::personality::{Personality, PersonalityManager};
use serde_json::Value;

pub struct PersonalityTool;

#[async_trait]
impl Tool for PersonalityTool {
    fn name(&self) -> &str {
        "Personality"
    }

    fn description(&self) -> &str {
        "管理 Agent 的人格/灵魂系统（SOUL.md）。\
         支持以下操作：\
         - list: 列出所有可用的人格\
         - current: 获取当前激活的人格\
         - switch: 切换到指定人格\
         - create: 创建新人格\
         - delete: 删除人格\
         人格内容会注入到系统提示词中，影响 Agent 的行为风格和偏好。"
    }

    fn input_schema(&self) -> Value {
        serde_json::json!({
            "type": "object",
            "properties": {
                "action": {
                    "type": "string",
                    "enum": ["list", "current", "switch", "create", "delete"],
                    "description": "要执行的操作"
                },
                "name": {
                    "type": "string",
                    "description": "人格名称（switch/create/delete 时必需）"
                },
                "content": {
                    "type": "string",
                    "description": "SOUL.md 正文内容（create 时必需）"
                },
                "description": {
                    "type": "string",
                    "description": "人格描述（create 时可选）"
                },
                "version": {
                    "type": "string",
                    "description": "人格版本（create 时可选，默认 1.0.0）"
                }
            },
            "required": ["action"]
        })
    }

    fn category(&self) -> ToolCategory {
        ToolCategory::Agent
    }

    fn domain(&self) -> ToolDomain {
        ToolDomain::General
    }

    fn is_concurrency_safe(&self) -> bool {
        false
    }

    fn is_destructive(&self) -> bool {
        true
    }

    async fn call(&self, input: Value, _ctx: &ToolContext) -> Result<ToolResult, ToolError> {
        let action = input["action"].as_str().unwrap_or("").to_lowercase();

        match action.as_str() {
            "list" => self.action_list().await,
            "current" => self.action_current().await,
            "switch" => self.action_switch(&input).await,
            "create" => self.action_create(&input).await,
            "delete" => self.action_delete(&input).await,
            _ => Err(ToolError::invalid_input(format!(
                "未知的 action: '{}'。支持: list, current, switch, create, delete",
                action
            ))),
        }
    }
}

impl PersonalityTool {
    async fn action_list(&self) -> Result<ToolResult, ToolError> {
        let names = PersonalityManager::list().map_err(ToolError::execution_failed)?;
        if names.is_empty() {
            return Ok(ToolResult::success(
                "没有已创建的人格。使用 action: \"create\" 创建新人格。",
            ));
        }
        let active = PersonalityManager::get_active()
            .ok()
            .flatten()
            .map(|p| p.name);
        let mut out = String::from("## 可用人格列表\n\n");
        for name in &names {
            let marker = if active.as_deref() == Some(name.as_str()) {
                " ← 当前激活"
            } else {
                ""
            };
            // 列表场景下加载失败时降级显示，不阻塞整个列表
            let (version, description) = match PersonalityManager::load(name) {
                Ok(p) => (p.version, p.description),
                Err(_) => (String::new(), String::new()),
            };
            out.push_str(&format!(
                "- **{}** (v{}){}: {}\n",
                name,
                if version.is_empty() { "?" } else { &version },
                marker,
                if description.is_empty() {
                    "(无描述)"
                } else {
                    &description
                },
            ));
        }
        out.push_str(&format!("\n共 {} 个人格。", names.len()));
        Ok(ToolResult {
            content: out,
            is_error: false,
            truncated: false,
            metadata: Some(serde_json::json!({
                "personalities": names,
                "active": active,
            })),
            duration_ms: None,
            progress: Vec::new(),
        })
    }

    async fn action_current(&self) -> Result<ToolResult, ToolError> {
        match PersonalityManager::get_active().map_err(ToolError::execution_failed)? {
            Some(p) => Ok(ToolResult {
                content: format!(
                    "## 当前人格: {}\n\n**版本**: {}\n**描述**: {}\n\n---\n\n{}",
                    p.name,
                    p.version,
                    if p.description.is_empty() {
                        "(无)"
                    } else {
                        &p.description
                    },
                    p.content,
                ),
                is_error: false,
                truncated: false,
                metadata: Some(serde_json::json!({
                    "name": p.name,
                    "version": p.version,
                    "description": p.description,
                    "content_length": p.content.len(),
                })),
                duration_ms: None,
                progress: Vec::new(),
            }),
            None => Ok(ToolResult::success(
                "当前没有激活的人格。使用 action: \"switch\" 激活一个人格。",
            )),
        }
    }

    async fn action_switch(&self, input: &Value) -> Result<ToolResult, ToolError> {
        let name = input["name"].as_str().unwrap_or("").to_string();
        if name.is_empty() {
            return Err(ToolError::invalid_input("name 参数在 switch 操作中是必需的"));
        }
        PersonalityManager::set_active(&name).map_err(ToolError::execution_failed)?;
        let p = PersonalityManager::load(&name).map_err(ToolError::execution_failed)?;
        Ok(ToolResult {
            content: format!(
                "已切换到人格 '{}' (v{})。{}",
                p.name,
                p.version,
                if p.description.is_empty() {
                    String::new()
                } else {
                    format!("描述: {}", p.description)
                },
            ),
            is_error: false,
            truncated: false,
            metadata: Some(serde_json::json!({
                "active_personality": p.name,
                "version": p.version,
            })),
            duration_ms: None,
            progress: Vec::new(),
        })
    }

    async fn action_create(&self, input: &Value) -> Result<ToolResult, ToolError> {
        let name = input["name"].as_str().unwrap_or("").to_string();
        let content = input["content"].as_str().unwrap_or("").to_string();
        if name.is_empty() {
            return Err(ToolError::invalid_input("name 参数在 create 操作中是必需的"));
        }
        if content.is_empty() {
            return Err(ToolError::invalid_input("content 参数在 create 操作中是必需的"));
        }
        let description = input["description"].as_str().unwrap_or("").to_string();
        let version = input["version"].as_str().unwrap_or("1.0.0").to_string();

        // 检查是否已存在
        let soul_path = PersonalityManager::personalities_dir().join(&name).join("SOUL.md");
        if soul_path.exists() {
            return Err(ToolError::execution_failed(format!(
                "人格 '{}' 已存在。请先删除或使用不同名称。",
                name
            )));
        }

        let personality = Personality {
            name: name.clone(),
            version: version.clone(),
            description: description.clone(),
            content,
            identity: String::new(),
            user: String::new(),
            created_at: chrono::Utc::now(),
        };
        PersonalityManager::save(&personality).map_err(ToolError::execution_failed)?;

        Ok(ToolResult {
            content: format!(
                "人格 '{}' (v{}) 已创建。使用 action: \"switch\" 将其激活。",
                name, version
            ),
            is_error: false,
            truncated: false,
            metadata: Some(serde_json::json!({
                "name": name,
                "version": version,
                "description": description,
                "content_length": personality.content.len(),
            })),
            duration_ms: None,
            progress: Vec::new(),
        })
    }

    async fn action_delete(&self, input: &Value) -> Result<ToolResult, ToolError> {
        let name = input["name"].as_str().unwrap_or("").to_string();
        if name.is_empty() {
            return Err(ToolError::invalid_input("name 参数在 delete 操作中是必需的"));
        }
        let was_active = PersonalityManager::get_active()
            .ok()
            .flatten()
            .is_some_and(|p| p.name == name);

        PersonalityManager::delete(&name).map_err(ToolError::execution_failed)?;
        if was_active {
            let _ = PersonalityManager::clear_active();
        }

        Ok(ToolResult {
            content: format!(
                "人格 '{}' 已删除。{}",
                name,
                if was_active {
                    "该人格之前处于激活状态，已自动清除激活标记。"
                } else {
                    ""
                }
            ),
            is_error: false,
            truncated: false,
            metadata: Some(serde_json::json!({
                "deleted": name,
                "was_active": was_active,
            })),
            duration_ms: None,
            progress: Vec::new(),
        })
    }
}
