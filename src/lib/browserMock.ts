// SPDX-License-Identifier: AGPL-3.0-only

// i18n-exempt: Mock data for browser preview mode. Not user-facing UI.
import i18n from "@/i18n";
/**
 * Browser-mode mock backend using localStorage.
 * Activated when the app runs outside Tauri (e.g. `pnpm dev` in browser).
 * Provides CRUD operations for providers, conversations, apps, settings, and gateway.
 */

import type {
  Conversation,
  ConversationCategory,
  CreateSearchProviderInput,
  GatewayKey,
  KnowledgeBase,
  KnowledgeDocument,
  MemoryItem,
  MemoryNamespace,
  Message,
  PlatformConfig,
  PlatformSession,
  ProgramPolicy,
  SaveProgramPolicyInput,
  SearchProvider,
} from "@/types";
import type { Artifact } from "@/types";
import type { BackupManifest } from "@/types";
import type { CreateKnowledgeBaseInput } from "@/types";
import type { CreateMemoryItemInput, CreateMemoryNamespaceInput } from "@/types";
import { emitBrowserEvent } from "./browserEvents";

interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  tags: string[];
  version: number;
  is_preset: boolean;
  is_editable: boolean;
  is_public: boolean;
  trigger_config: Record<string, unknown>;
  nodes: unknown[];
  edges: unknown[];
  created_at: number;
  updated_at: number;
}

interface CreateWorkflowTemplateInput {
  name?: string;
  description?: string;
  tags?: string[];
  nodes?: unknown[];
  edges?: unknown[];
}

interface UpdateWorkflowTemplateInput {
  name?: string;
  description?: string;
  tags?: string[];
  nodes?: unknown[];
  edges?: unknown[];
}

interface ProviderKey {
  id: string;
  provider_id: string;
  key_encrypted: string;
  key_prefix: string;
  enabled: boolean;
  last_validated_at: number | null;
  last_error: string | null;
  rotation_index: number;
  created_at: number;
}

interface Provider {
  id: string;
  name: string;
  provider_type: string;
  api_host: string;
  api_path?: string;
  sort_order?: number;
  enabled: boolean;
  models: Array<{
    model_id: string;
    name: string;
    mode?: string;
    enabled?: boolean;
  }>;
  keys: ProviderKey[];
  proxy_config: unknown;
  created_at: number;
  updated_at: number;
}

interface Settings {
  [key: string]: unknown;
}

function genId(): string {
  return crypto.randomUUID();
}

function nowTs(): number {
  return Date.now();
}

function getStore<T>(key: string, defaultValue: T): T {
  try {
    const data = localStorage.getItem(`axagent_${key}`);
    return data ? JSON.parse(data) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function setStore<T>(key: string, value: T): void {
  try {
    localStorage.setItem(`axagent_${key}`, JSON.stringify(value));
  } catch (e) {
    console.warn(`Failed to write localStorage key: axagent_${key}`, e);
  }
}

function generateBrowserResponse(userContent: string): string {
  const greeting = /^(你好|hi|hello|hey|嗨)/i.test(userContent.trim());
  if (greeting) {
    return i18n.t("browserMock.greeting");
  }
  const truncatedContent = userContent.length > 50 ? userContent.slice(0, 50) + "..." : userContent;
  return i18n.t("browserMock.receivedMessage", { userContent: truncatedContent });
}

// ── Built-in Providers ──────────────────────────────────────────────────

const BUILT_IN_PROVIDERS = [
  {
    id: "builtin-openai",
    name: "OpenAI",
    provider_type: "openai",
    api_host: "https://api.openai.com",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-openai",
        model_id: "gpt-5.5",
        name: "gpt-5.5",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-openai",
        model_id: "gpt-5.4",
        name: "gpt-5.4",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-openai",
        model_id: "gpt-5.4-mini",
        name: "gpt-5.4-mini",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-openai",
        model_id: "o4-mini",
        name: "o4-mini",
        capabilities: ["TextGeneration", "Reasoning", "FunctionCalling"],
        max_tokens: 200000,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 0,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-openai-responses",
    name: "OpenAI Responses",
    provider_type: "openai_responses",
    api_host: "https://api.openai.com",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-openai-responses",
        model_id: "gpt-5.5",
        name: "gpt-5.5",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-openai-responses",
        model_id: "gpt-5.4",
        name: "gpt-5.4",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-openai-responses",
        model_id: "gpt-5.4-mini",
        name: "gpt-5.4-mini",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-openai-responses",
        model_id: "o4-mini",
        name: "o4-mini",
        capabilities: ["TextGeneration", "Reasoning", "FunctionCalling"],
        max_tokens: 200000,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 1,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-gemini",
    name: "Gemini",
    provider_type: "gemini",
    api_host: "https://generativelanguage.googleapis.com",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-gemini",
        model_id: "gemini-3.5-flash",
        name: "gemini-3.5-flash",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-gemini",
        model_id: "gemini-2.5-flash",
        name: "gemini-2.5-flash",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-gemini",
        model_id: "gemini-2.5-pro",
        name: "gemini-2.5-pro",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 1048576,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 2,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-anthropic",
    name: "Claude",
    provider_type: "anthropic",
    api_host: "https://api.anthropic.com",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-anthropic",
        model_id: "claude-sonnet-4-6",
        name: "claude-sonnet-4-6",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling"],
        max_tokens: 200000,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-anthropic",
        model_id: "claude-haiku-4-5",
        name: "claude-haiku-4-5",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling"],
        max_tokens: 200000,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-anthropic",
        model_id: "claude-opus-4-8",
        name: "claude-opus-4-8",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 200000,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 3,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-deepseek",
    name: "DeepSeek",
    provider_type: "openai",
    api_host: "https://api.deepseek.com",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-deepseek",
        model_id: "deepseek-v4-flash",
        name: "deepseek-v4-flash",
        capabilities: ["TextGeneration", "FunctionCalling"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-deepseek",
        model_id: "deepseek-v4-pro",
        name: "deepseek-v4-pro",
        capabilities: ["TextGeneration", "Reasoning", "FunctionCalling"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 4,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-qwen",
    name: i18n.t("browserMock.tongyi"),
    provider_type: "openai",
    api_host: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-qwen",
        model_id: "qwen3.7-max",
        name: "qwen3.7-max",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-qwen",
        model_id: "qwen3.6-plus",
        name: "qwen3.6-plus",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 1048576,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-qwen",
        model_id: "qwen3.6-flash",
        name: "qwen3.6-flash",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 1048576,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 5,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-kimi",
    name: "Kimi",
    provider_type: "openai",
    api_host: "https://api.moonshot.cn/v1",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-kimi",
        model_id: "kimi-k2.6",
        name: "kimi-k2.6",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 262144,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-kimi",
        model_id: "kimi-k2.5",
        name: "kimi-k2.5",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling", "Reasoning"],
        max_tokens: 262144,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 6,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-doubao",
    name: i18n.t("browserMock.doubao"),
    provider_type: "openai",
    api_host: "https://ark.cn-beijing.volces.com/api/v3",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-doubao",
        model_id: "doubao-1.5-pro-256k",
        name: "doubao-1.5-pro-256k",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling"],
        max_tokens: 262144,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-doubao",
        model_id: "doubao-1.5-lite-32k",
        name: "doubao-1.5-lite-32k",
        capabilities: ["TextGeneration", "FunctionCalling"],
        max_tokens: 32768,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 7,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-siliconflow",
    name: i18n.t("browserMock.siliconFlow"),
    provider_type: "openai",
    api_host: "https://api.siliconflow.cn/v1",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-siliconflow",
        model_id: "Pro/deepseek-ai/DeepSeek-R1",
        name: "Pro/deepseek-ai/DeepSeek-R1",
        capabilities: ["TextGeneration", "Reasoning", "FunctionCalling"],
        max_tokens: 65536,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-siliconflow",
        model_id: "Pro/deepseek-ai/DeepSeek-V3",
        name: "Pro/deepseek-ai/DeepSeek-V3",
        capabilities: ["TextGeneration", "FunctionCalling"],
        max_tokens: 65536,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-siliconflow",
        model_id: "Qwen/Qwen3-235B-A22B",
        name: "Qwen/Qwen3-235B-A22B",
        capabilities: ["TextGeneration", "Reasoning", "FunctionCalling"],
        max_tokens: 262144,
        enabled: false,
        param_overrides: null,
      },
      {
        provider_id: "builtin-siliconflow",
        model_id: "Qwen/Qwen3-32B",
        name: "Qwen/Qwen3-32B",
        capabilities: ["TextGeneration", "Reasoning", "FunctionCalling"],
        max_tokens: 262144,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 8,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-glm",
    name: "GLM",
    provider_type: "openai",
    api_host: "https://open.bigmodel.cn/api/paas",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-glm",
        model_id: "glm-5",
        name: "glm-5",
        capabilities: ["TextGeneration", "Reasoning", "FunctionCalling"],
        max_tokens: 128000,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-glm",
        model_id: "glm-4-plus",
        name: "glm-4-plus",
        capabilities: ["TextGeneration", "Vision", "FunctionCalling"],
        max_tokens: 128000,
        enabled: false,
        param_overrides: null,
      },
      {
        provider_id: "builtin-glm",
        model_id: "glm-4-flash",
        name: "glm-4-flash",
        capabilities: ["TextGeneration", "Vision"],
        max_tokens: 128000,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 6,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-minimax",
    name: "MiniMax",
    provider_type: "openai",
    api_host: "https://api.minimaxi.com",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-minimax",
        model_id: "MiniMax-M3",
        name: "MiniMax-M3",
        capabilities: ["TextGeneration", "Reasoning", "FunctionCalling"],
        max_tokens: 1000000,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-minimax",
        model_id: "MiniMax-S1",
        name: "MiniMax-S1",
        capabilities: ["TextGeneration"],
        max_tokens: 245760,
        enabled: false,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 7,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
  {
    id: "builtin-nvidia",
    name: "NVIDIA",
    provider_type: "openai",
    api_host: "https://integrate.api.nvidia.com/v1",
    api_path: null,
    enabled: true,
    models: [
      {
        provider_id: "builtin-nvidia",
        model_id: "meta/llama-4-maverick-17b-128e-instruct",
        name: "Llama 4 Maverick",
        capabilities: ["TextGeneration", "FunctionCalling"],
        max_tokens: 128000,
        enabled: true,
        param_overrides: null,
      },
      {
        provider_id: "builtin-nvidia",
        model_id: "deepseek-ai/deepseek-v3",
        name: "DeepSeek V3",
        capabilities: ["TextGeneration", "Reasoning"],
        max_tokens: 128000,
        enabled: true,
        param_overrides: null,
      },
    ],
    keys: [],
    proxy_config: null,
    sort_order: 8,
    created_at: 1700000000000,
    updated_at: 1700000000000,
  },
];

function initProviders(): Record<string, unknown>[] {
  const existing = getStore<Record<string, unknown>[]>("providers", []);
  if (existing.length === 0) {
    setStore("providers", BUILT_IN_PROVIDERS);
    return [...BUILT_IN_PROVIDERS];
  }
  // Restore missing models for built-in providers (e.g. after a bad fetch_remote_models wipe)
  let dirty = false;
  const existingMap = new Map(existing.map((p) => [p.id, p]));
  for (const builtin of BUILT_IN_PROVIDERS) {
    const stored = existingMap.get(builtin.id) as
      | (Provider & { models?: Array<{ model_id: string; name: string }> })
      | undefined;
    if (stored && (!stored.models || stored.models.length === 0)) {
      stored.models = [...builtin.models] as typeof stored.models;
      dirty = true;
    }
  }
  if (dirty) {
    setStore("providers", existing);
  }
  return existing;
}

// ── Preset Workflow Templates（与后端 opc_workflows 同步） ─────────────
//
// 共 86 个预设工作流，对应后端：
//   - seed_industries.rs: 9 个（workflow-* 前缀，9 大行业）
//   - seed_production.rs: 2 个（prod-* 前缀，生产级复杂工作流）
//   - seed_extended.rs: 75 个（wf-* 前缀，17 个领域）
//
// 浏览器模式下 nodes/edges 留空，仅用于列表展示和路由占位。
// 桌面模式下由 ensure_opc_workflows_seeded 写入完整节点定义。

interface PresetWorkflowTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  tags: string[];
  version: number;
  is_preset: boolean;
  is_editable: boolean;
  is_public: boolean;
  trigger_config: { trigger_type: string; config: Record<string, unknown> };
  nodes: unknown[];
  edges: unknown[];
  input_schema: unknown;
  output_schema: unknown;
  variables: unknown[];
  error_config: unknown;
  created_at: number;
  updated_at: number;
}

function makePresetTemplate(
  id: string,
  name: string,
  description: string,
  icon: string,
  tags: string[],
): PresetWorkflowTemplate {
  const ts = nowTs();
  return {
    id,
    name,
    description,
    icon,
    tags,
    version: 1,
    is_preset: true,
    is_editable: true,
    is_public: false,
    trigger_config: { trigger_type: "manual", config: {} },
    nodes: [],
    edges: [],
    input_schema: null,
    output_schema: null,
    variables: [],
    error_config: null,
    created_at: ts,
    updated_at: ts,
  };
}

function makePresetWorkflowTemplates(): PresetWorkflowTemplate[] {
  const templates: PresetWorkflowTemplate[] = [];

  // ═══ seed_industries.rs: 9 个行业工作流（CEO/CFO/CMO/CPO/COO 视角） ═══
  templates.push(makePresetTemplate("workflow-ai-research", "AI 科技研究报告", "AI 技术调研、原型验证与报告", "🤖", ["ai", "research", "opc"]));
  templates.push(makePresetTemplate("workflow-software-dev", "软件开发流程", "需求→架构→编码→测试→部署", "💻", ["dev", "software", "opc"]));
  templates.push(makePresetTemplate("workflow-finance-invest", "金融投资分析", "市场调研与投资决策分析", "💰", ["finance", "investment", "opc"]));
  templates.push(makePresetTemplate("workflow-sales-growth", "销售增长流程", "客户开发→签约→交付", "📈", ["sales", "growth", "opc"]));
  templates.push(makePresetTemplate("workflow-content-media", "内容营销流程", "内容策划、创作与分发", "📝", ["content", "media", "opc"]));
  templates.push(makePresetTemplate("workflow-industry-consulting", "行业咨询流程", "行业研究→方案设计→交付报告", "💼", ["consulting", "industry", "opc"]));
  templates.push(makePresetTemplate("workflow-accounting", "会计财务流程", "发票创建→审批→通知→KPI 记录", "🧾", ["finance", "accounting", "opc"]));
  templates.push(makePresetTemplate("workflow-ecommerce", "电商运营流程", "选品→店铺→营销→订单", "🛍️", ["ecommerce", "brand", "opc"]));
  templates.push(makePresetTemplate("workflow-education", "教育培训流程", "课程设计→内容制作→学员管理→评估", "🎓", ["education", "training", "opc"]));

  // ═══ seed_production.rs: 2 个生产级复杂工作流 ═══
  templates.push(makePresetTemplate("prod-landing-page", "Landing Page 生产流水线", "Copy+UI 并行→前端开发→Growth 审查→条件回环", "🚀", ["production", "landing-page", "opc"]));
  templates.push(makePresetTemplate("prod-startup-mvp", "Startup MVP 流水线", "从想法到 MVP 的完整生产流程", "🌱", ["production", "startup", "mvp", "opc"]));

  // ═══ seed_extended.rs: 75 个工作流（17 个领域） ═══
  // 1. Engineering (12)
  const eng: [string, string, string, string][] = [
    ["wf-eng-code-review", "代码审查流水线", "AI 工程师审查代码质量、安全、性能", "👀"],
    ["wf-eng-arch-review", "架构评审", "后端架构师评审系统设计方案的可行性", "🏗️"],
    ["wf-eng-deploy", "DevOps 部署流水线", "自动化构建、测试、部署到生产环境", "🚀"],
    ["wf-eng-refactor", "代码重构", "系统性地重构遗留代码提高可维护性", "🔧"],
    ["wf-eng-api-design", "API 设计", "设计 REST/GraphQL API 并生成文档", "🔌"],
    ["wf-eng-db-migrate", "数据库迁移", "设计并安全执行数据库模型变更", "🗄️"],
    ["wf-eng-perf-opt", "性能优化", "分析和优化系统性能瓶颈", "⚡"],
    ["wf-eng-ci-setup", "CI/CD 配置", "搭建持续集成/持续部署流水线", "🔄"],
    ["wf-eng-monitor-setup", "监控告警配置", "搭建应用监控、日志和告警系统", "📊"],
    ["wf-eng-security-review", "安全审查", "代码安全审计: 漏洞扫描、依赖检查", "🛡️"],
    ["wf-eng-onboarding", "开发入职", "新项目环境搭建和开发指南", "📖"],
    ["wf-eng-tech-debt", "技术债管理", "识别、评估和消除代码库中的技术债务", "📉"],
  ];
  for (const [id, name, desc, icon] of eng) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["engineering", "cto", "opc"]));
  }

  // 2. Marketing (10)
  const mkt: [string, string, string, string][] = [
    ["wf-mkt-email-campaign", "邮件营销活动", "策划、设计、发送邮件营销活动并分析效果", "📧"],
    ["wf-mkt-seo-audit", "SEO 审计", "网站 SEO 全面审计并优化", "🔍"],
    ["wf-mkt-social-plan", "社交媒体策略", "制定社交媒体运营和内容日历", "📱"],
    ["wf-mkt-brand-guide", "品牌指南", "制定品牌视觉和文案规范", "🎨"],
    ["wf-mkt-pr-plan", "公关传播计划", "策划新闻稿和媒体传播方案", "📰"],
    ["wf-mkt-ab-test", "A/B 测试", "设计、执行和分析 A/B 测试", "🧪"],
    ["wf-mkt-influencer", "红人营销", "寻找和对接行业 KOL 合作", "🤳"],
    ["wf-mkt-analytics", "营销数据分析", "整合多渠道数据生成营销洞察", "📈"],
    ["wf-mkt-competitive-intel", "竞争情报", "持续监控竞争对手动态", "🕵️"],
    ["wf-mkt-webinar", "线上研讨会", "策划和执行线上研讨会活动", "🎥"],
  ];
  for (const [id, name, desc, icon] of mkt) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["marketing", "cmo", "opc"]));
  }

  // 3. Specialized (10)
  const spc: [string, string, string, string][] = [
    ["wf-spc-change-mgmt", "变更管理", "企业变革管理: 评估影响、制定沟通、执行", "🔄"],
    ["wf-spc-m-a", "并购整合", "并购后业务、团队、系统整合", "🤝"],
    ["wf-spc-legal-review", "合同审查", "审查法律合同条款和风险", "⚖️"],
    ["wf-spc-hire", "招聘流程", "从职位描述到 Offer 的完整招聘", "🎯"],
    ["wf-spc-onboard", "员工入职", "新员工入职流程: 账号、文档、培训", "📋"],
    ["wf-spc-data-privacy", "数据隐私合规", "GDPR/个保法合规审计和整改", "🔒"],
    ["wf-spc-grant", "项目申请", "撰写和提交项目申请", "📝"],
    ["wf-spc-supply-chain", "供应链优化", "分析和优化供应链效率", "📦"],
    ["wf-spc-esg", "ESG 报告", "环境、社会和治理报告编制", "🌱"],
    ["wf-spc-localization", "本地化", "产品和服务本地化适配", "🌍"],
  ];
  for (const [id, name, desc, icon] of spc) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["specialized", "opc"]));
  }

  // 4. Sales (5)
  const sal: [string, string, string, string][] = [
    ["wf-sal-outbound", "外呼获客", "制定和执行主动外呼获客策略", "📞"],
    ["wf-sal-deal-strategy", "交易策略", "制定大客户交易赢单策略", "🏆"],
    ["wf-sal-pipeline-review", "商机复盘", "销售商机管道的全面复盘", "📊"],
    ["wf-sal-proposal", "方案建议书", "为客户撰写定制化方案建议书", "📄"],
    ["wf-sal-account-plan", "客户规划", "制定关键客户年度合作计划", "🤝"],
  ];
  for (const [id, name, desc, icon] of sal) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["sales", "cmo", "opc"]));
  }

  // 5. Design (4)
  const des: [string, string, string, string][] = [
    ["wf-des-ux-research", "用户研究", "用户访谈、可用性测试和洞察", "👥"],
    ["wf-des-prototype", "原型设计", "从线框图到交互原型", "🎨"],
    ["wf-des-design-system", "设计系统", "搭建和维护统一的设计系统", "📐"],
    ["wf-des-accessibility", "无障碍审计", "审计和修复产品无障碍问题", "♿"],
  ];
  for (const [id, name, desc, icon] of des) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["design", "cpo", "opc"]));
  }

  // 6. Testing (3)
  const tst: [string, string, string, string][] = [
    ["wf-tst-plan", "测试计划", "制定完整测试策略和计划", "📋"],
    ["wf-tst-automation", "自动化测试", "编写和维护自动化测试脚本", "🤖"],
    ["wf-tst-perf", "性能测试", "负载测试和性能基准", "⚡"],
  ];
  for (const [id, name, desc, icon] of tst) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["testing", "cto", "opc"]));
  }

  // 7. Finance (3)
  const fin: [string, string, string, string][] = [
    ["wf-fin-budget", "预算编制", "编制年度预算和滚动预测", "💰"],
    ["wf-fin-tax", "税务申报", "准备和提交税务申报材料", "🧾"],
    ["wf-fin-cost-analysis", "成本分析", "全面分析运营成本和优化空间", "📉"],
  ];
  for (const [id, name, desc, icon] of fin) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["finance", "cfo", "opc"]));
  }

  // 8. Security (4)
  const sec: [string, string, string, string][] = [
    ["wf-sec-pentest", "渗透测试", "对应用和基础设施进行渗透测试", "🔓"],
    ["wf-sec-compliance", "合规审计", "检查安全合规标准和差距", "✅"],
    ["wf-sec-incident", "安全事件响应", "检测、分析和响应安全事件", "🚨"],
    ["wf-sec-threat-intel", "威胁情报", "收集和分析最新安全威胁情报", "🕵️"],
  ];
  for (const [id, name, desc, icon] of sec) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["security", "cto", "opc"]));
  }

  // 9. Support (3)
  const sup: [string, string, string, string][] = [
    ["wf-sup-ticket", "客户工单处理", "接收、分类、处理和关闭客户工单", "🎫"],
    ["wf-sup-faq", "FAQ 知识库", "从客户问题提取和更新知识库", "📚"],
    ["wf-sup-satisfaction", "客户满意度调查", "设计、发放和分析满意度调查", "📊"],
  ];
  for (const [id, name, desc, icon] of sup) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["support", "coo", "opc"]));
  }

  // 10. Product (3)
  const prod: [string, string, string, string][] = [
    ["wf-prod-roadmap", "产品路线图", "制定季度产品路线图", "🗺️"],
    ["wf-prod-spec", "产品规格书", "编写功能规格和验收标准", "📄"],
    ["wf-prod-launch", "产品发布", "新产品/功能发布流程", "🚀"],
  ];
  for (const [id, name, desc, icon] of prod) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["product", "cpo", "opc"]));
  }

  // 11. Project Management (3)
  const pm: [string, string, string, string][] = [
    ["wf-pm-sprint", "Sprint 规划", "迭代冲刺规划和任务分配", "📋"],
    ["wf-pm-risk", "风险管理", "识别、评估和应对项目风险", "⚠️"],
    ["wf-pm-status", "项目状态报告", "生成项目周报和状态更新", "📊"],
  ];
  for (const [id, name, desc, icon] of pm) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["pm", "coo", "opc"]));
  }

  // 12. Academic (2)
  const acd: [string, string, string, string][] = [
    ["wf-acd-literature", "文献综述", "系统性地综述学术文献", "📚"],
    ["wf-acd-research", "研究方案", "设计学术研究方案和方法论", "🔬"],
  ];
  for (const [id, name, desc, icon] of acd) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["academic", "ceo", "opc"]));
  }

  // 13. GIS (4)
  const gis: [string, string, string, string][] = [
    ["wf-gis-analysis", "空间分析", "地理空间数据分析和可视化", "🗺️"],
    ["wf-gis-mapping", "地图制作", "专业地图制图和符号设计", "🗺️"],
    ["wf-gis-3d-scene", "三维场景", "构建三维地理场景和可视化", "🏔️"],
    ["wf-gis-drone", "无人机测绘", "无人机航拍数据处理和分析", "🛸"],
  ];
  for (const [id, name, desc, icon] of gis) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["gis", "ceo", "opc"]));
  }

  // 14. Game Dev (3)
  const gd: [string, string, string, string][] = [
    ["wf-gd-concept", "游戏概念设计", "从想法到完整的游戏设计文档", "🎮"],
    ["wf-gd-prototype", "游戏原型", "快速搭建可玩原型验证核心机制", "🎮"],
    ["wf-gd-qa", "游戏测试", "全面测试游戏功能和体验", "🎮"],
  ];
  for (const [id, name, desc, icon] of gd) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["gamedev", "cto", "opc"]));
  }

  // 15. Paid Media (2)
  const paid: [string, string, string, string][] = [
    ["wf-pm-campaign", "广告活动管理", "规划、执行和优化付费广告活动", "📺"],
    ["wf-pm-roi", "广告 ROI 分析", "分析各渠道广告投入产出比", "📊"],
  ];
  for (const [id, name, desc, icon] of paid) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["paid-media", "opc"]));
  }

  // 16. Spatial Computing (2)
  const spatial: [string, string, string, string][] = [
    ["wf-spatial-ar", "AR 应用设计", "增强现实应用概念和交互设计", "🥽"],
    ["wf-spatial-scene", "空间场景", "构建沉浸式 3D 空间场景", "🏠"],
  ];
  for (const [id, name, desc, icon] of spatial) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["spatial", "cto", "opc"]));
  }

  // 17. Strategy (2)
  const strat: [string, string, string, string][] = [
    ["wf-strat-market-entry", "市场进入策略", "制定新市场进入策略和计划", "🎯"],
    ["wf-strat-biz-plan", "商业计划书", "编写完整商业计划书", "📄"],
  ];
  for (const [id, name, desc, icon] of strat) {
    templates.push(makePresetTemplate(id, name, desc, icon, ["strategy", "ceo", "opc"]));
  }

  return templates;
}

// ── Default Settings ────────────────────────────────────────────────────

const DEFAULT_SETTINGS = {
  theme_mode: "system",
  primary_color: "#17A93D",
  font_size: 14,
  language: "zh-CN",
  send_on_enter: true,
  stream_response: true,
  global_shortcut: "CmdOrCtrl+Shift+A",
  shortcut_toggle_current_window: "CmdOrCtrl+Shift+A",
  shortcut_toggle_all_windows: "CmdOrCtrl+Shift+Alt+A",
  shortcut_close_window: "CmdOrCtrl+Shift+W",
  shortcut_new_conversation: "CmdOrCtrl+N",
  shortcut_open_settings: "CmdOrCtrl+,",
  shortcut_toggle_model_selector: "CmdOrCtrl+Shift+M",
  shortcut_fill_last_message: "CmdOrCtrl+Shift+ArrowUp",
  shortcut_clear_context: "CmdOrCtrl+Shift+K",
  shortcut_clear_conversation_messages: "CmdOrCtrl+Shift+Backspace",
  shortcut_toggle_gateway: "CmdOrCtrl+Shift+G",
  global_shortcuts_enabled: true,
  shortcut_registration_logs_enabled: false,
  shortcut_trigger_toast_enabled: false,
  proxy_enabled: false,
  proxy_url: "",
  auto_backup: false,
  backup_interval_hours: 24,
  content_safety_enabled: true,
  last_selected_conversation_id: null,
};

// ── Command Handler ─────────────────────────────────────────────────────

// ── 计划确认闸门（P0-2）浏览器模式模拟 ──
// agent_query 在开启 requirePlanApproval 时弹出计划草稿并挂起，直到
// agent_approve_plan 被调用（approve/reject）。用于 e2e 测试事件驱动流程。
const planDecisionResolvers = new Map<string, (decision: string) => void>();

function waitForPlanDecision(conversationId: string): Promise<string> {
  return new Promise<string>((resolve) => {
    planDecisionResolvers.set(conversationId, resolve);
  });
}

function resolvePlanDecision(conversationId: string, decision: string): void {
  const resolver = planDecisionResolvers.get(conversationId);
  if (resolver) {
    planDecisionResolvers.delete(conversationId);
    resolver(decision);
  }
}

export async function handleCommand<T>(
  cmd: string,
  args?: Record<string, unknown>,
): Promise<T> {
  await new Promise((r) => setTimeout(r, 5));

  switch (cmd) {
    // ── Settings ──────────────────────────────────────────────────────
    case "get_settings":
      return getStore("settings", DEFAULT_SETTINGS) as T;
    case "save_settings": {
      const settings = (args as { settings?: Partial<Settings> }).settings ?? {};
      const current = getStore<Settings>(
        "settings",
        DEFAULT_SETTINGS as Settings,
      );
      const merged = { ...current, ...settings };
      setStore("settings", merged);
      return merged as T;
    }

    // ── Providers ─────────────────────────────────────────────────────
    case "list_providers":
      return initProviders() as T;
    case "create_provider": {
      const input = (args as { input?: Partial<Provider> }).input
        ?? ({} as Partial<Provider>);
      const id = genId();
      const now = nowTs();
      const provider: Provider = {
        id,
        name: input.name ?? "",
        provider_type: input.provider_type ?? "",
        api_host: input.api_host ?? "",
        enabled: input.enabled ?? true,
        models: input.models ?? [],
        keys: [],
        proxy_config: null,
        created_at: now,
        updated_at: now,
      };
      const providers = getStore<Provider[]>("providers", []);
      providers.push(provider);
      setStore("providers", providers);
      return provider as T;
    }
    case "update_provider": {
      const { id, input } = args as { id?: string; input?: Partial<Provider> };
      const providers = getStore<Provider[]>("providers", []);
      const idx = providers.findIndex((p) => p.id === id);
      if (idx === -1) {
        throw new Error("Provider not found");
      }
      if (input?.name !== undefined) {
        providers[idx].name = input.name;
      }
      if (input?.provider_type !== undefined) {
        providers[idx].provider_type = input.provider_type;
      }
      if (input?.api_host !== undefined) {
        providers[idx].api_host = input.api_host;
      }
      if (input?.enabled !== undefined) {
        providers[idx].enabled = input.enabled;
      }
      if (input?.api_path !== undefined) {
        providers[idx].api_path = input.api_path;
      }
      if (input?.sort_order !== undefined) {
        providers[idx].sort_order = input.sort_order;
      }
      providers[idx].updated_at = nowTs();
      setStore("providers", providers);
      return providers[idx] as T;
    }
    case "delete_provider": {
      const { id } = args as { id?: string };
      const providers = getStore<Provider[]>("providers", []).filter(
        (p) => p.id !== id,
      );
      setStore("providers", providers);
      return undefined as T;
    }
    case "reorder_providers": {
      const { providerIds } = args as { providerIds?: string[] };
      const providers = getStore<Provider[]>("providers", []);
      if (providerIds) {
        const providerMap = new Map(providers.map((p) => [p.id, p]));
        for (let i = 0; i < providerIds.length; i++) {
          const p = providerMap.get(providerIds[i]);
          if (p) {
            p.sort_order = i;
          }
        }
        providers.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
        setStore("providers", providers);
      }
      return undefined as T;
    }
    case "toggle_provider": {
      const { id, enabled } = args as { id?: string; enabled?: boolean };
      const providers = getStore<Provider[]>("providers", []);
      const idx = providers.findIndex((p) => p.id === id);
      if (idx !== -1) {
        providers[idx].enabled = enabled ?? false;
        providers[idx].updated_at = nowTs();
        setStore("providers", providers);
      }
      return undefined as T;
    }
    case "add_provider_key": {
      const { providerId, rawKey } = args as {
        providerId?: string;
        rawKey?: string;
      };
      // SECURITY (S5): 浏览器 mock 模式下，对 API Key 进行 base64 编码存储，防止明文泄露
      const encodedKey = rawKey ? btoa(rawKey) : "";
      console.warn(
        "[browserMock] SECURITY: API key is stored with obfuscation in localStorage. Do NOT use browser mock mode in production.",
      );
      const key: ProviderKey = {
        id: genId(),
        provider_id: providerId ?? "",
        key_encrypted: encodedKey,
        key_prefix: (rawKey ?? "").substring(0, 8) + "...",
        enabled: true,
        last_validated_at: null,
        last_error: null,
        rotation_index: 0,
        created_at: nowTs(),
      };
      const providers = getStore<Provider[]>("providers", []);
      const idx = providers.findIndex((p) => p.id === providerId);
      if (idx !== -1) {
        providers[idx].keys.push(key);
        setStore("providers", providers);
      }
      return key as T;
    }
    case "delete_provider_key": {
      const { keyId } = args as { keyId?: string };
      const providers = getStore<Provider[]>("providers", []);
      for (const p of providers) {
        p.keys = p.keys.filter((k) => k.id !== keyId);
      }
      setStore("providers", providers);
      return undefined as T;
    }
    case "toggle_provider_key": {
      const { keyId, enabled } = args as { keyId?: string; enabled?: boolean };
      const providers = getStore<Provider[]>("providers", []);
      for (const p of providers) {
        for (const k of p.keys) {
          if (k.id === keyId) {
            k.enabled = enabled ?? true;
          }
        }
      }
      setStore("providers", providers);
      return undefined as T;
    }
    case "validate_provider_key":
      return true as T;
    case "save_models": {
      const { providerId, models } = args as {
        providerId?: string;
        models?: Array<{
          model_id: string;
          name: string;
          mode?: string;
          enabled?: boolean;
        }>;
      };
      const providers = getStore<Provider[]>("providers", []);
      const idx = providers.findIndex((p) => p.id === providerId);
      if (idx !== -1 && models) {
        providers[idx].models = models;
        setStore("providers", providers);
      }
      return undefined as T;
    }
    case "toggle_model": {
      const { providerId, modelId, enabled } = args as {
        providerId?: string;
        modelId?: string;
        enabled?: boolean;
      };
      const providers = getStore<Provider[]>("providers", []);
      const pIdx = providers.findIndex((p) => p.id === providerId);
      if (pIdx !== -1) {
        const model = providers[pIdx].models.find(
          (m) => m.model_id === modelId,
        );
        if (model) {
          model.enabled = enabled;
          setStore("providers", providers);
          return model as T;
        }
      }
      throw new Error("Model not found");
    }
    case "update_model_params": {
      const { providerId, modelId, overrides } = args as {
        providerId?: string;
        modelId?: string;
        overrides?: Record<string, unknown>;
      };
      const providers = getStore<Provider[]>("providers", []);
      const pIdx = providers.findIndex((p) => p.id === providerId);
      if (pIdx !== -1) {
        const model = providers[pIdx].models.find(
          (m) => m.model_id === modelId,
        );
        if (model) {
          (model as Record<string, unknown>).param_overrides = overrides;
          setStore("providers", providers);
          return model as T;
        }
      }
      throw new Error("Model not found");
    }
    case "fetch_remote_models": {
      const providers = getStore<Provider[]>("providers", []);
      const target = providers.find(
        (p) => p.id === (args as { providerId?: string }).providerId,
      );
      return (target?.models ?? []) as T;
    }

    // ── Conversations ─────────────────────────────────────────────────
    case "list_conversations":
      return getStore<Conversation[]>("conversations", []).filter(
        (c) => !c.is_archived,
      ) as T;
    case "list_archived_conversations":
      return getStore<Conversation[]>("conversations", []).filter(
        (c) => c.is_archived,
      ) as T;
    case "create_conversation": {
      const { title, modelId, providerId, systemPrompt } = args as Record<
        string,
        unknown
      >;
      const conv = {
        id: genId(),
        title,
        model_id: modelId,
        provider_id: providerId,
        system_prompt: systemPrompt || null,
        temperature: null,
        max_tokens: null,
        top_p: null,
        frequency_penalty: null,
        search_enabled: false,
        search_provider_id: null,
        thinking_budget: null,
        enabled_mcp_server_ids: [],
        enabled_knowledge_base_ids: [],
        enabled_memory_namespace_ids: [],
        message_count: 0,
        is_pinned: false,
        is_archived: false,
        created_at: nowTs(),
        updated_at: nowTs(),
      };
      const convs = getStore<Record<string, unknown>[]>("conversations", []);
      convs.push(conv);
      setStore("conversations", convs);
      return conv as T;
    }
    case "update_conversation": {
      const { id, input } = args as {
        id?: string;
        input?: Partial<Conversation>;
      };
      const convs = getStore<Conversation[]>("conversations", []);
      const idx = convs.findIndex((c) => c.id === id);
      if (idx !== -1 && input) {
        if (input.title !== undefined) {
          convs[idx].title = input.title;
        }
        if (input.category_id !== undefined) {
          convs[idx].category_id = input.category_id;
        }
        if (input.provider_id !== undefined) {
          convs[idx].provider_id = input.provider_id;
        }
        if (input.model_id !== undefined) {
          convs[idx].model_id = input.model_id;
        }
        if (input.temperature !== undefined) {
          convs[idx].temperature = input.temperature;
        }
        if (input.max_tokens !== undefined) {
          convs[idx].max_tokens = input.max_tokens;
        }
        if (input.top_p !== undefined) {
          convs[idx].top_p = input.top_p;
        }
        if (input.frequency_penalty !== undefined) {
          convs[idx].frequency_penalty = input.frequency_penalty;
        }
        convs[idx].updated_at = nowTs();
        setStore("conversations", convs);
        return convs[idx] as T;
      }
      throw new Error("Conversation not found");
    }
    case "delete_conversation": {
      const { id } = args as { id?: string };
      const convs = getStore<Conversation[]>("conversations", []).filter(
        (c) => c.id !== id,
      );
      setStore("conversations", convs);
      const msgs = getStore<Message[]>("messages", []).filter(
        (m) => m.conversation_id !== id,
      );
      setStore("messages", msgs);
      return undefined as T;
    }
    case "toggle_pin_conversation": {
      const { id } = args as { id?: string };
      const convs = getStore<Conversation[]>("conversations", []);
      const idx = convs.findIndex((c) => c.id === id);
      if (idx !== -1) {
        convs[idx].is_pinned = !convs[idx].is_pinned;
        convs[idx].updated_at = nowTs();
        setStore("conversations", convs);
        return convs[idx] as T;
      }
      throw new Error("Conversation not found");
    }
    case "toggle_archive_conversation": {
      const { id } = args as { id?: string };
      const convs = getStore<Conversation[]>("conversations", []);
      const idx = convs.findIndex((c) => c.id === id);
      if (idx !== -1) {
        convs[idx].is_archived = !convs[idx].is_archived;
        convs[idx].updated_at = nowTs();
        setStore("conversations", convs);
        return convs[idx] as T;
      }
      throw new Error("Conversation not found");
    }
    case "list_conversation_categories":
      return getStore<ConversationCategory[]>(
        "conversation_categories",
        [],
      ) as T;
    case "create_conversation_category": {
      const { input } = args as { input: ConversationCategory };
      const cats = getStore<ConversationCategory[]>(
        "conversation_categories",
        [],
      );
      const maxOrder = cats.reduce(
        (m: number, c) => Math.max(m, c.sort_order ?? 0),
        -1,
      );
      const cat: ConversationCategory = {
        id: genId(),
        name: input.name,
        icon_type: input.icon_type ?? null,
        icon_value: input.icon_value ?? null,
        system_prompt: input.system_prompt ?? null,
        default_provider_id: input.default_provider_id ?? null,
        default_model_id: input.default_model_id ?? null,
        default_temperature: input.default_temperature ?? null,
        default_max_tokens: input.default_max_tokens ?? null,
        default_top_p: input.default_top_p ?? null,
        default_frequency_penalty: input.default_frequency_penalty ?? null,
        sort_order: maxOrder + 1,
        is_collapsed: true,
        created_at: nowTs(),
        updated_at: nowTs(),
      };
      cats.push(cat);
      setStore("conversation_categories", cats);
      return cat as T;
    }
    case "update_conversation_category": {
      const { id, input } = args as {
        id: string;
        input: Partial<ConversationCategory>;
      };
      const cats = getStore<ConversationCategory[]>(
        "conversation_categories",
        [],
      );
      const idx = cats.findIndex((c) => c.id === id);
      if (idx !== -1) {
        if (input.name !== undefined) {
          cats[idx].name = input.name;
        }
        if (input.icon_type !== undefined) {
          cats[idx].icon_type = input.icon_type;
        }
        if (input.icon_value !== undefined) {
          cats[idx].icon_value = input.icon_value;
        }
        if (input.system_prompt !== undefined) {
          cats[idx].system_prompt = input.system_prompt;
        }
        if (input.default_provider_id !== undefined) {
          cats[idx].default_provider_id = input.default_provider_id;
        }
        if (input.default_model_id !== undefined) {
          cats[idx].default_model_id = input.default_model_id;
        }
        if (input.default_temperature !== undefined) {
          cats[idx].default_temperature = input.default_temperature;
        }
        if (input.default_max_tokens !== undefined) {
          cats[idx].default_max_tokens = input.default_max_tokens;
        }
        if (input.default_top_p !== undefined) {
          cats[idx].default_top_p = input.default_top_p;
        }
        if (input.default_frequency_penalty !== undefined) {
          cats[idx].default_frequency_penalty = input.default_frequency_penalty;
        }
        cats[idx].updated_at = nowTs();
        setStore("conversation_categories", cats);
        return cats[idx] as T;
      }
      throw new Error("Category not found");
    }
    case "delete_conversation_category": {
      const { id } = args as { id: string };
      const cats = getStore<ConversationCategory[]>(
        "conversation_categories",
        [],
      ).filter((c) => c.id !== id);
      setStore("conversation_categories", cats);
      const convs = getStore<Conversation[]>("conversations", []);
      convs.forEach((c) => {
        if (c.category_id === id) {
          c.category_id = null;
        }
      });
      setStore("conversations", convs);
      return undefined as T;
    }
    case "reorder_conversation_categories": {
      const { categoryIds } = args as { categoryIds: string[] };
      const cats = getStore<ConversationCategory[]>(
        "conversation_categories",
        [],
      );
      const catMap = new Map(cats.map((c) => [c.id, c]));
      for (let i = 0; i < categoryIds.length; i++) {
        const c = catMap.get(categoryIds[i]);
        if (c) {
          c.sort_order = i;
        }
      }
      cats.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      setStore("conversation_categories", cats);
      return undefined as T;
    }
    case "set_conversation_category_collapsed": {
      const { id, collapsed } = args as { id?: string; collapsed?: boolean };
      const cats = getStore<ConversationCategory[]>(
        "conversation_categories",
        [],
      );
      const idx = cats.findIndex((c) => c.id === id);
      if (idx !== -1) {
        cats[idx].is_collapsed = collapsed ?? false;
        cats[idx].updated_at = nowTs();
        setStore("conversation_categories", cats);
      }
      return undefined as T;
    }
    case "agent_get_session": {
      // Browser mock: return null session (not yet initialized)
      return null as T;
    }
    case "agent_update_session": {
      // Browser mock: return no cwd (will trigger workspace creation)
      return { cwd: null } as T;
    }
    case "agent_ensure_workspace": {
      const workspacePath = "/mock/workspace/" + Date.now();
      return { workspacePath } as T;
    }
    case "list_agency_experts": {
      return [] as T;
    }
    case "agent_query": {
      const req = (args as {
        request?: { requirePlanApproval?: boolean; input?: string; conversationId?: string };
      } | undefined)?.request;
      // P0-2：开启计划确认时，模拟后端判定为复杂任务并弹出计划草稿等待用户确认
      if (req?.requirePlanApproval) {
        const conversationId = req.conversationId ?? `mock-${genId()}`;
        const input = req.input ?? "";
        emitBrowserEvent("agent-plan-ready-for-approval", {
          conversationId,
          plan: JSON.stringify({
            task_preview: input.slice(0, 200),
            selected_engine: "ReactEngine",
            features: {
              node_count: 3,
              estimated_tool_rounds: 2,
              requires_verification: true,
              has_branches: false,
              has_conditions: false,
            },
            note: "任务已被判定为复杂任务，请确认后执行。",
          }),
        });
        const decision = await waitForPlanDecision(conversationId);
        if (decision !== "approve") {
          return { conversationId, assistantMessageId: "", status: "rejected" } as T;
        }
        // 批准：模拟流式完成，使前端 eventPromise 正常 resolve
        const assistantId = genId();
        emitBrowserEvent("agent-message-id", { conversationId, assistantMessageId: assistantId });
        emitBrowserEvent("agent-done", {
          conversationId,
          assistantMessageId: assistantId,
          text: "（模拟）计划已批准，执行完成。",
          thinking: "",
          usage: { input_tokens: 1, output_tokens: 1 },
        });
        return { conversationId, assistantMessageId: "", status: undefined } as T;
      }
      // Browser mock: return immediately without error
      return undefined as T;
    }
    case "agent_approve_plan": {
      const req = (args as {
        request?: { conversationId?: string; decision?: string };
      } | undefined)?.request;
      if (req?.conversationId && req?.decision) {
        resolvePlanDecision(req.conversationId, req.decision);
      }
      return undefined as T;
    }
    case "plan_list": {
      return [] as T;
    }
    case "plan_generate": {
      // Browser mock: return a draft plan for review
      const { conversationId, content } = args as { conversationId: string; content: string };
      const planId = genId();
      const now = Date.now();
      return {
        id: planId,
        conversation_id: conversationId,
        user_message_id: genId(),
        title: content?.slice(0, 60) || "Mock Plan",
        steps: [
          {
            id: genId(),
            title: i18n.t("browserMock.analyzeRequirements"),
            description: i18n.t("browserMock.understandGoal"),
            status: "pending",
            estimated_tools: ["Read"],
            result: null,
          },
          {
            id: genId(),
            title: i18n.t("browserMock.designPlan"),
            description: i18n.t("browserMock.implementSteps"),
            status: "pending",
            estimated_tools: ["Write"],
            result: null,
          },
          {
            id: genId(),
            title: i18n.t("browserMock.verifyResult"),
            description: i18n.t("browserMock.confirmCompletion"),
            status: "pending",
            estimated_tools: ["Bash"],
            result: null,
          },
        ],
        status: "reviewing",
        is_active: true,
        created_under_strategy: "plan",
        created_at: now,
        updated_at: now,
      } as T;
    }
    case "plan_execute": {
      // Browser mock: return immediately, execution handled by events
      return undefined as T;
    }
    case "plan_cancel": {
      return undefined as T;
    }
    case "plan_activate": {
      const { planId } = args as { planId: string; conversationId: string };
      const now = Date.now();
      return {
        id: planId,
        conversation_id: (args as { conversationId: string }).conversationId,
        user_message_id: genId(),
        title: "Restored Plan",
        steps: [],
        status: "reviewing",
        is_active: true,
        created_under_strategy: "plan",
        created_at: now,
        updated_at: now,
      } as T;
    }
    case "plan_modify_step": {
      return undefined as T;
    }
    case "send_message": {
      const raw = (args as { params?: unknown }).params ?? args;
      const { conversationId, content, attachments, options } = raw as {
        conversationId: string;
        content: string;
        attachments?: unknown[];
        options?: { requirePlanApproval?: boolean };
      };
      // P0-2 plan approval gate (browser mock): hang until user approves/rejects
      if (options?.requirePlanApproval) {
        emitBrowserEvent("agent-plan-ready-for-approval", {
          conversationId,
          plan: JSON.stringify({
            task_preview: content.slice(0, 200),
            selected_engine: "ReactEngine",
            features: {
              node_count: 3,
              estimated_tool_rounds: 2,
              requires_verification: true,
              has_branches: false,
              has_conditions: false,
            },
            note: "任务已被判定为复杂任务，请确认后执行。",
          }),
        });
        const decision = await waitForPlanDecision(conversationId);
        if (decision !== "approve") {
          return { rejected: true, conversationId } as T;
        }
      }
      const userMsgId = genId();
      const userMsg = {
        id: userMsgId,
        conversation_id: conversationId,
        role: "user",
        content,
        thinking: null,
        attachments: attachments || [],
        created_at: nowTs(),
        parent_message_id: null,
        version_index: 0,
        is_active: true,
      };
      const msgs = getStore<Record<string, unknown>[]>("messages", []);
      msgs.push(userMsg);

      // Generate a simulated AI response in browser mode
      const aiMsg = {
        id: genId(),
        conversation_id: conversationId,
        role: "assistant",
        content: generateBrowserResponse(content),
        thinking: null,
        attachments: [],
        created_at: nowTs() + 1,
        parent_message_id: userMsgId,
        version_index: 0,
        is_active: true,
      };
      msgs.push(aiMsg);
      setStore("messages", msgs);
      return userMsg as T;
    }
    case "list_messages": {
      const { conversationId } = args as { conversationId?: string };
      const msgs = getStore<Message[]>("messages", []).filter(
        (m) => m.conversation_id === conversationId,
      );
      return msgs as T;
    }
    case "list_messages_page": {
      const {
        conversationId,
        limit = 10,
        beforeMessageId = null,
      } = args as {
        conversationId: string;
        limit?: number;
        beforeMessageId?: string | null;
      };
      const allMessages = getStore<Message[]>("messages", [])
        .filter((m) => m.conversation_id === conversationId)
        .sort((a, b) => a.created_at - b.created_at);
      const cursorIndex = beforeMessageId
        ? allMessages.findIndex((m) => m.id === beforeMessageId)
        : allMessages.length;
      const endIndex = cursorIndex >= 0 ? cursorIndex : allMessages.length;
      const startIndex = Math.max(0, endIndex - (limit ?? 10));
      const pageMessages = allMessages.slice(startIndex, endIndex);
      return {
        messages: pageMessages,
        has_older: startIndex > 0,
        oldest_message_id: pageMessages[0]?.id ?? null,
      } as T;
    }
    case "search_conversations": {
      const { query } = args as { query: string };
      const convs = getStore<Conversation[]>("conversations", []);
      const results = convs.flatMap((c) =>
        c.title.toLowerCase().includes(query.toLowerCase())
          ? [{ conversation_id: c.id, title: c.title, snippet: "" }]
          : []
      );
      return results as T;
    }
    case "regenerate_message": {
      const regenRaw = (args as { params?: unknown }).params ?? args;
      const { conversationId: regenConvId, userMessageId: regenUserMsgId } = regenRaw as {
        conversationId?: string;
        userMessageId?: string;
      };
      const regenMsgs = getStore<Message[]>("messages", []);
      const convMsgs = regenMsgs.filter(
        (m) => m.conversation_id === regenConvId,
      );
      let lastUserMsg: Message | null = null;
      if (regenUserMsgId) {
        // Fix: when userMessageId is explicitly specified, only use that exact message;
        // do NOT silently fall back to the last user message if not found.
        lastUserMsg = convMsgs.find(
          (m) => m.id === regenUserMsgId && m.role === "user",
        ) ?? null;
      } else {
        // Fallback: no specific userMessageId → find the last user message
        for (let i = convMsgs.length - 1; i >= 0; i--) {
          if (convMsgs[i].role === "user") {
            lastUserMsg = convMsgs[i];
            break;
          }
        }
      }
      if (lastUserMsg) {
        const existingVersions = regenMsgs.filter(
          (m) => m.parent_message_id === lastUserMsg!.id && m.role === "assistant",
        );
        const nextVersion = existingVersions.length;
        for (const m of regenMsgs) {
          if (
            m.parent_message_id === lastUserMsg!.id
            && m.role === "assistant"
          ) {
            m.is_active = false;
          }
        }
        // Create new AI version
        const newAiMsg: Message = {
          id: genId(),
          conversation_id: regenConvId!,
          role: "assistant",
          content: generateBrowserResponse(lastUserMsg!.content),
          provider_id: null,
          model_id: null,
          token_count: null,
          thinking: null,
          attachments: [],
          tool_calls_json: null,
          tool_call_id: null,
          created_at: nowTs(),
          parent_message_id: lastUserMsg!.id,
          version_index: nextVersion,
          is_active: true,
          status: "complete",
        };
        regenMsgs.push(newAiMsg);
        setStore("messages", regenMsgs);
      }
      return undefined as T;
    }
    case "list_message_versions": {
      const { parentMessageId } = args as { parentMessageId?: string };
      const allMsgs = getStore<Message[]>("messages", []);
      return allMsgs.filter(
        (m) => m.parent_message_id === parentMessageId,
      ) as T;
    }
    case "switch_message_version": {
      const { parentMessageId: switchParent, messageId: switchTarget } = args as {
        parentMessageId?: string;
        messageId?: string;
      };
      const switchMsgs = getStore<Message[]>("messages", []);
      for (const m of switchMsgs) {
        if (m.parent_message_id === switchParent && m.role === "assistant") {
          m.is_active = m.id === switchTarget;
        }
      }
      setStore("messages", switchMsgs);
      return undefined as T;
    }
    case "delete_message_group": {
      const { userMessageId } = args as { userMessageId?: string };
      const delMsgs = getStore<Message[]>("messages", []);
      const filtered = delMsgs.filter(
        (m) => m.id !== userMessageId && m.parent_message_id !== userMessageId,
      );
      setStore("messages", filtered);
      return undefined as T;
    }

    // ── Gateway ───────────────────────────────────────────────────────
    case "list_gateway_keys":
      return getStore<GatewayKey[]>("gateway_keys", []) as T;
    case "create_gateway_key": {
      const input = (args as { input?: Partial<GatewayKey> }).input ?? {};
      const key: GatewayKey = {
        id: genId(),
        name: input.name ?? "",
        key_hash: "",
        key_prefix: "",
        enabled: input.enabled ?? true,
        created_at: nowTs(),
        last_used_at: null,
        has_encrypted_key: true,
      };
      const keys = getStore<GatewayKey[]>("gateway_keys", []);
      keys.push(key);
      setStore("gateway_keys", keys);
      return {
        gateway_key: key,
        plain_key: `sk-mock-plain-key-${genId().substring(0, 8)}`,
      } as T;
    }
    case "delete_gateway_key": {
      const { id } = args as { id?: string };
      const keys = getStore<GatewayKey[]>("gateway_keys", []).filter(
        (k) => k.id !== id,
      );
      setStore("gateway_keys", keys);
      return undefined as T;
    }
    case "toggle_gateway_key": {
      const { id, enabled } = args as { id?: string; enabled?: boolean };
      const keys = getStore<GatewayKey[]>("gateway_keys", []);
      const idx = keys.findIndex((k) => k.id === id);
      if (idx !== -1) {
        keys[idx].enabled = enabled ?? false;
        setStore("gateway_keys", keys);
      }
      return undefined as T;
    }
    case "get_gateway_metrics":
      return {
        total_requests: 0,
        successful_requests: 0,
        failed_requests: 0,
        avg_latency_ms: 0,
        requests_per_minute: 0,
        active_keys: 0,
        uptime_seconds: 0,
      } as T;
    case "get_gateway_usage_by_key":
    case "get_gateway_usage_by_provider":
    case "get_gateway_usage_by_day":
      return [] as T;
    case "get_gateway_status":
      return {
        is_running: false,
        listen_address: "127.1.0.0",
        port: 3000,
        ssl_enabled: false,
        started_at: null,
        https_port: null,
        force_ssl: false,
      } as T;
    case "get_connected_programs":
      return [] as T;
    case "start_gateway":
    case "stop_gateway":
      return undefined as T;

    // ── Data management ───────────────────────────────────────────────
    case "export_data":
      return { path: "export.json" } as T;
    case "import_data":
      return undefined as T;
    case "clear_data":
      localStorage.clear();
      return undefined as T;

    // ── Phase 2: Search Providers ──────────────────────────────────────
    case "list_search_providers":
      return getStore("search_providers", []) as T;
    case "create_search_provider": {
      const sps = getStore<SearchProvider[]>("search_providers", []);
      const spInput = (args as { input?: CreateSearchProviderInput }).input
        ?? ({} as CreateSearchProviderInput);
      const sp: SearchProvider = {
        id: genId(),
        name: spInput.name,
        providerType: spInput.providerType,
        endpoint: spInput.endpoint,
        hasApiKey: !!spInput.apiKey,
        enabled: spInput.enabled ?? true,
        resultLimit: spInput.resultLimit ?? 10,
        timeoutMs: spInput.timeoutMs ?? 5000,
      };
      sps.push(sp);
      setStore("search_providers", sps);
      return sp as T;
    }
    case "update_search_provider": {
      const sps2 = getStore<SearchProvider[]>("search_providers", []);
      const spUpdateId = (args as { id?: string }).id;
      const spInput = (args as { input?: Partial<CreateSearchProviderInput> }).input ?? {};
      const spi = sps2.findIndex((s) => s.id === spUpdateId);
      if (spi >= 0) {
        if (spInput.name !== undefined) {
          sps2[spi].name = spInput.name;
        }
        if (spInput.endpoint !== undefined) {
          sps2[spi].endpoint = spInput.endpoint;
        }
        if (spInput.enabled !== undefined) {
          sps2[spi].enabled = spInput.enabled;
        }
        if (spInput.region !== undefined) {
          sps2[spi].region = spInput.region;
        }
        if (spInput.language !== undefined) {
          sps2[spi].language = spInput.language;
        }
        if (spInput.safeSearch !== undefined) {
          sps2[spi].safeSearch = spInput.safeSearch;
        }
        if (spInput.resultLimit !== undefined) {
          sps2[spi].resultLimit = spInput.resultLimit;
        }
        if (spInput.timeoutMs !== undefined) {
          sps2[spi].timeoutMs = spInput.timeoutMs;
        }
        if (spInput.apiKey !== undefined) {
          sps2[spi].hasApiKey = !!spInput.apiKey;
        }
        setStore("search_providers", sps2);
        return sps2[spi] as T;
      }
      return undefined as T;
    }
    case "delete_search_provider": {
      const sps3 = getStore<SearchProvider[]>("search_providers", []);
      setStore(
        "search_providers",
        sps3.filter((s) => s.id !== (args as { id?: string })?.id),
      );
      return undefined as T;
    }
    case "test_search_provider":
      return { ok: true, latency_ms: 120 } as T;

    // ── Phase 2: MCP Servers ──────────────────────────────────────────
    case "list_local_tools":
      return [
        {
          groupId: "builtin-file-read",
          groupName: i18n.t("browserMock.fileRead"),
          description: i18n.t("browserMock.fileReadDesc"),
          enabled: true,
          tools: [
            {
              name: "FileRead",
              description: "读取文件内容。支持文本文件（可指定行范围）、图片、PDF。",
              category: "file_read",
              isDestructive: false,
              isReadOnly: true,
              isConcurrencySafe: true,
              enabled: true,
            },
            {
              name: "Glob",
              description: "使用 glob 模式搜索文件。返回匹配的文件路径列表。",
              category: "file_read",
              isDestructive: false,
              isReadOnly: true,
              isConcurrencySafe: true,
              enabled: true,
            },
            {
              name: "Grep",
              description: "在文件中搜索匹配正则表达式的内容。",
              category: "file_read",
              isDestructive: false,
              isReadOnly: true,
              isConcurrencySafe: true,
              enabled: true,
            },
          ],
        },
        {
          groupId: "builtin-file-write",
          groupName: i18n.t("browserMock.fileWrite"),
          description: i18n.t("browserMock.fileWriteDesc"),
          enabled: true,
          tools: [
            {
              name: "FileWrite",
              description: "创建新文件或完全覆盖已有文件（⚠️ 不可逆）。",
              category: "file_write",
              isDestructive: true,
              isReadOnly: false,
              isConcurrencySafe: false,
              enabled: true,
            },
            {
              name: "FileEdit",
              description: "精确编辑文件（字符串替换）。通过 old_string/new_string 搜索替换。",
              category: "file_write",
              isDestructive: true,
              isReadOnly: false,
              isConcurrencySafe: false,
              enabled: false,
            },
            {
              name: "DeleteFile",
              description: "删除指定路径的文件。此操作不可逆。",
              category: "file_write",
              isDestructive: true,
              isReadOnly: false,
              isConcurrencySafe: false,
              enabled: true,
            },
          ],
        },
        {
          groupId: "builtin-shell",
          groupName: i18n.t("browserMock.shellCommand"),
          description: i18n.t("browserMock.shellCommandDesc"),
          enabled: false,
          tools: [
            {
              name: "Bash",
              description: "执行 shell 命令。适用：运行测试、构建、git 操作。危险命令需权限确认。",
              category: "shell",
              isDestructive: true,
              isReadOnly: false,
              isConcurrencySafe: false,
              enabled: true,
            },
          ],
        },
      ] as T;
    case "toggle_local_tool_group":
      return {
        groupId: (args as Record<string, unknown>)?.groupId,
        groupName: "",
        description: "",
        enabled: true,
        tools: [],
      } as T;
    case "toggle_single_tool":
      return [] as T;
    case "list_mcp_servers":
      return getStore("mcp_servers", []) as T;
    case "create_mcp_server": {
      const mcps = getStore<Record<string, unknown>[]>("mcp_servers", []);
      const mcp = {
        id: genId(),
        ...(args as Record<string, unknown>),
        status: "disconnected",
        created_at: nowTs(),
        updated_at: nowTs(),
      };
      mcps.push(mcp);
      setStore("mcp_servers", mcps);
      return mcp as T;
    }
    case "update_mcp_server": {
      const mcps2 = getStore<Record<string, unknown>[]>("mcp_servers", []);
      const mi = mcps2.findIndex(
        (m) => m.id === (args as Record<string, unknown>)?.id,
      );
      if (mi >= 0) {
        Object.assign(mcps2[mi], args, { updated_at: nowTs() });
        setStore("mcp_servers", mcps2);
        return mcps2[mi] as T;
      }
      return undefined as T;
    }
    case "delete_mcp_server": {
      const mcps3 = getStore<Record<string, unknown>[]>("mcp_servers", []);
      setStore(
        "mcp_servers",
        mcps3.filter((m) => m.id !== (args as Record<string, unknown>)?.id),
      );
      return undefined as T;
    }
    case "connect_mcp_server":
      return { status: "connected" } as T;
    case "disconnect_mcp_server":
      return { status: "disconnected" } as T;
    case "list_mcp_tools":
      return [
        { name: "web_search", description: "Search the web", parameters: {} },
        {
          name: "calculator",
          description: "Evaluate math expressions",
          parameters: {},
        },
      ] as T;
    case "execute_tool":
      return {
        success: true,
        output: `Mock result for tool "${(args as Record<string, unknown>)?.tool_name ?? "unknown"}"`,
      } as T;
    case "test_mcp_server":
      return { ok: true, error: undefined } as T;
    case "list_tool_executions":
      return [] as T;

    // ── Phase 2: Knowledge Base ───────────────────────────────────────
    case "list_knowledge_bases":
      return getStore<KnowledgeBase[]>("knowledge_bases", []) as T;
    case "create_knowledge_base": {
      const input = (args as { input?: CreateKnowledgeBaseInput }).input
        ?? ({} as CreateKnowledgeBaseInput);
      const kbs = getStore<KnowledgeBase[]>("knowledge_bases", []);
      const kb: KnowledgeBase & {
        documents: KnowledgeDocument[];
        created_at: number;
        updated_at: number;
      } = {
        id: genId(),
        name: input.name,
        description: input.description,
        embeddingProvider: input.embeddingProvider,
        enabled: input.enabled ?? true,
        sortOrder: kbs.length,
        documents: [],
        created_at: nowTs(),
        updated_at: nowTs(),
      };
      kbs.push(kb);
      setStore("knowledge_bases", kbs);
      return kb as T;
    }
    case "update_knowledge_base": {
      const kbs2 = getStore<KnowledgeBase[]>("knowledge_bases", []);
      const { id, input } = args as {
        id: string;
        input?: Partial<KnowledgeBase>;
      };
      const ki = kbs2.findIndex((k) => k.id === id);
      if (ki >= 0) {
        if (input?.name !== undefined) {
          kbs2[ki].name = input.name;
        }
        if (input?.description !== undefined) {
          kbs2[ki].description = input.description;
        }
        if (input?.enabled !== undefined) {
          kbs2[ki].enabled = input.enabled;
        }
        setStore("knowledge_bases", kbs2);
        return kbs2[ki] as T;
      }
      return undefined as T;
    }
    case "delete_knowledge_base": {
      const kbs3 = getStore<KnowledgeBase[]>("knowledge_bases", []);
      setStore(
        "knowledge_bases",
        kbs3.filter((k) => k.id !== (args as { id?: string })?.id),
      );
      return undefined as T;
    }
    case "add_knowledge_document": {
      const kbs4 = getStore<
        (KnowledgeBase & {
          documents: KnowledgeDocument[];
          updated_at: number;
        })[]
      >("knowledge_bases", []);
      const { baseId, ...docInput } = args as {
        baseId?: string;
        title?: string;
        sourcePath?: string;
      };
      const kbi = kbs4.findIndex((k) => k.id === baseId);
      if (kbi >= 0) {
        const doc: KnowledgeDocument = {
          id: genId(),
          knowledgeBaseId: baseId!,
          title: docInput.title ?? "Untitled",
          sourcePath: docInput.sourcePath ?? "",
          mimeType: "text/plain",
          sizeBytes: 0,
          indexingStatus: "pending",
          docType: "document",
        };
        kbs4[kbi].documents = [...(kbs4[kbi].documents || []), doc];
        kbs4[kbi].updated_at = nowTs();
        setStore("knowledge_bases", kbs4);
        return doc as T;
      }
      return undefined as T;
    }
    case "list_knowledge_documents": {
      const kbs5 = getStore<
        (KnowledgeBase & {
          documents: KnowledgeDocument[];
          updated_at: number;
        })[]
      >("knowledge_bases", []);
      const target = kbs5.find(
        (k) => k.id === (args as { baseId?: string })?.baseId,
      );
      return (target?.documents ?? []) as T;
    }
    case "delete_knowledge_document": {
      const kbs6 = getStore<
        (KnowledgeBase & {
          documents: KnowledgeDocument[];
          updated_at: number;
        })[]
      >("knowledge_bases", []);
      const delDocId = (args as { id?: string })?.id;
      for (const kb of kbs6) {
        const docs = kb.documents || [];
        const filtered = docs.filter((d) => d.id !== delDocId);
        if (filtered.length !== docs.length) {
          kb.documents = filtered;
          kb.updated_at = nowTs();
          break;
        }
      }
      setStore("knowledge_bases", kbs6);
      return undefined as T;
    }
    case "query_knowledge":
    case "search_knowledge_base":
      return [] as T;
    case "rebuild_knowledge_index":
    case "clear_knowledge_index":
      return undefined as T;

    // ── Phase 2: Memory ───────────────────────────────────────────────
    case "list_memory_namespaces":
      return getStore<MemoryNamespace[]>("memory_namespaces", []) as T;
    case "create_memory_namespace": {
      const input = (args as { input?: CreateMemoryNamespaceInput }).input
        ?? ({} as CreateMemoryNamespaceInput);
      const mns = getStore<MemoryNamespace[]>("memory_namespaces", []);
      const mn: MemoryNamespace & {
        items: MemoryItem[];
        created_at: number;
        updated_at: number;
      } = {
        id: genId(),
        name: input.name,
        scope: input.scope ?? "global",
        embeddingProvider: input.embeddingProvider,
        sortOrder: mns.length,
        items: [],
        created_at: nowTs(),
        updated_at: nowTs(),
      };
      mns.push(mn);
      setStore("memory_namespaces", mns);
      return mn as T;
    }
    case "delete_memory_namespace": {
      const mns2 = getStore<MemoryNamespace[]>("memory_namespaces", []);
      setStore(
        "memory_namespaces",
        mns2.filter((n) => n.id !== (args as { id?: string })?.id),
      );
      return undefined as T;
    }
    case "add_memory_item": {
      const mns3 = getStore<
        (MemoryNamespace & { items: MemoryItem[]; updated_at: number })[]
      >("memory_namespaces", []);
      const inputMem = (args as { input?: CreateMemoryItemInput }).input
        ?? ({} as CreateMemoryItemInput);
      const mni = mns3.findIndex((n) => n.id === inputMem?.namespaceId);
      if (mni >= 0) {
        const item: MemoryItem = {
          id: genId(),
          namespaceId: inputMem.namespaceId!,
          title: inputMem.title ?? "",
          content: inputMem.content ?? "",
          source: inputMem.source ?? "manual",
          indexStatus: "pending",
          tier: "working",
          importance: 0.5,
          nature: "semantic",
          tags: [],
          accessCount: 0,
          updatedAt: new Date().toISOString(),
        };
        mns3[mni].items = [...(mns3[mni].items || []), item];
        mns3[mni].updated_at = nowTs();
        setStore("memory_namespaces", mns3);
        return item as T;
      }
      return undefined as T;
    }
    case "list_memory_items": {
      const mns4 = getStore<(MemoryNamespace & { items: MemoryItem[] })[]>(
        "memory_namespaces",
        [],
      );
      const ns = mns4.find(
        (n) => n.id === (args as { namespaceId?: string })?.namespaceId,
      );
      return (ns?.items ?? []) as T;
    }
    case "delete_memory_item": {
      const mns5 = getStore<
        (MemoryNamespace & { items: MemoryItem[]; updated_at: number })[]
      >("memory_namespaces", []);
      const delItemId = (args as { id?: string })?.id;
      for (const mns of mns5) {
        const items = mns.items || [];
        const filtered = items.filter((i) => i.id !== delItemId);
        if (filtered.length !== items.length) {
          mns.items = filtered;
          mns.updated_at = nowTs();
          break;
        }
      }
      setStore("memory_namespaces", mns5);
      return undefined as T;
    }
    case "recall_memory":
    case "search_memory":
      return [] as T;
    case "rebuild_memory_index":
    case "clear_memory_index":
      return undefined as T;

    // ── Phase 2: Artifacts ────────────────────────────────────────────
    case "list_artifacts": {
      const allArtifacts = getStore<Artifact[]>("artifacts", []);
      const convId = (args as { conversationId?: string })?.conversationId;
      return (
        convId
          ? allArtifacts.filter((a) => a.conversationId === convId)
          : allArtifacts
      ) as T;
    }
    case "create_artifact": {
      const input = (args as { input?: Partial<Artifact> }).input ?? {};
      const arts = getStore<Artifact[]>("artifacts", []);
      const art: Artifact = {
        id: genId(),
        conversationId: input.conversationId ?? "",
        title: input.title ?? "Untitled",
        content: input.content ?? "",
        kind: input.kind ?? "note",
        format: input.format ?? "text",
        language: input.language,
        previewMode: input.previewMode,
        metadata: input.metadata,
        pinned: false,
        updatedAt: new Date().toISOString(),
      };
      arts.push(art);
      setStore("artifacts", arts);
      return art as T;
    }
    case "update_artifact": {
      const arts2 = getStore<Artifact[]>("artifacts", []);
      const artInput = (args as { id?: string; input?: Partial<Artifact> })
        .input;
      const ai = arts2.findIndex((a) => a.id === (args as { id?: string }).id);
      if (ai >= 0 && artInput) {
        if (artInput.title !== undefined) {
          arts2[ai].title = artInput.title;
        }
        if (artInput.content !== undefined) {
          arts2[ai].content = artInput.content;
        }
        if (artInput.format !== undefined) {
          arts2[ai].format = artInput.format;
        }
        if (artInput.language !== undefined) {
          arts2[ai].language = artInput.language;
        }
        if (artInput.previewMode !== undefined) {
          arts2[ai].previewMode = artInput.previewMode;
        }
        if (artInput.pinned !== undefined) {
          arts2[ai].pinned = artInput.pinned;
        }
        arts2[ai].updatedAt = new Date().toISOString();
        setStore("artifacts", arts2);
        return arts2[ai] as T;
      }
      return undefined as T;
    }
    case "delete_artifact": {
      const arts3 = getStore<Artifact[]>("artifacts", []);
      setStore(
        "artifacts",
        arts3.filter((a) => a.id !== (args as { id?: string })?.id),
      );
      return undefined as T;
    }

    // ── Phase 2: Conversation Branching ───────────────────────────────
    case "fork_conversation": {
      const convs = getStore<Record<string, unknown>[]>("conversations", []);
      const source = convs.find(
        (c) => c.id === (args as Record<string, unknown>)?.conversationId,
      );
      if (source) {
        const forked = {
          ...JSON.parse(JSON.stringify(source)),
          id: genId(),
          parent_id: source.id,
          title: (args as Record<string, unknown>)?.title
            ?? `Fork of ${source.title}`,
          created_at: nowTs(),
          updated_at: nowTs(),
        };
        convs.push(forked);
        setStore("conversations", convs);
        return forked as T;
      }
      return undefined as T;
    }
    case "list_branches": {
      const convs2 = getStore<Record<string, unknown>[]>("conversations", []);
      const parentId = (args as Record<string, unknown>)?.conversationId;
      return convs2.filter(
        (c) => c.parent_id === parentId || c.id === parentId,
      ) as T;
    }
    case "compare_branches": {
      const brA = (args as Record<string, unknown>)?.branchA;
      const brB = (args as Record<string, unknown>)?.branchB;
      return { branch_a: brA, branch_b: brB, differences: [] } as T;
    }

    // ── Phase 2: Context Sources ──────────────────────────────────────
    case "list_context_sources":
      return getStore("context_sources", []) as T;
    case "add_context_source": {
      const css = getStore<Record<string, unknown>[]>("context_sources", []);
      const cs = {
        id: genId(),
        ...(args as Record<string, unknown>),
        enabled: true,
        created_at: nowTs(),
        updated_at: nowTs(),
      };
      css.push(cs);
      setStore("context_sources", css);
      return cs as T;
    }
    case "remove_context_source": {
      const css2 = getStore<Record<string, unknown>[]>("context_sources", []);
      setStore(
        "context_sources",
        css2.filter((c) => c.id !== (args as Record<string, unknown>)?.id),
      );
      return undefined as T;
    }
    case "toggle_context_source": {
      const css3 = getStore<Record<string, unknown>[]>("context_sources", []);
      const csi = css3.findIndex(
        (c) => c.id === (args as Record<string, unknown>)?.id,
      );
      if (csi >= 0) {
        css3[csi].enabled = !css3[csi].enabled;
        css3[csi].updated_at = nowTs();
        setStore("context_sources", css3);
        return css3[csi] as T;
      }
      return undefined as T;
    }

    // ── Phase 2: Backup ──────────────────────────────────────────────
    case "create_backup": {
      const bkps = getStore<Record<string, unknown>[]>("backups", []);
      const bkp = {
        id: genId(),
        version: (args as Record<string, unknown>)?.format || "json",
        createdAt: new Date().toISOString(),
        encrypted: false,
        checksum: "mock-checksum",
        objectCountsJson: "{}",
        sourceAppVersion: "0.1.0",
        filePath: "/mock/path/axagent-backup.json",
        fileSize: 1024,
      };
      bkps.push(bkp);
      setStore("backups", bkps);
      return bkp as T;
    }
    case "list_backups":
      return getStore<BackupManifest[]>("backups", []) as T;
    case "delete_backup": {
      const backups = getStore<BackupManifest[]>("backups", []);
      const bkpId = (args as { backupId?: string })?.backupId;
      setStore(
        "backups",
        backups.filter((b) => b.id !== bkpId),
      );
      return undefined as T;
    }
    case "batch_delete_backups": {
      const allBkps = getStore<BackupManifest[]>("backups", []);
      const idsToDelete = (args as { backupIds?: string[] })?.backupIds || [];
      setStore(
        "backups",
        allBkps.filter((b) => !idsToDelete.includes(b.id)),
      );
      return undefined as T;
    }
    case "restore_backup":
      return undefined as T;
    case "get_backup_settings":
      return {
        enabled: false,
        intervalHours: 24,
        maxCount: 10,
        backupDir: "/mock/backups",
      } as T;
    case "update_backup_settings":
      return undefined as T;

    // ── Files Page ─────────────────────────────────────────────────────
    case "list_files_page_entries": {
      const category = (args as { category?: string })?.category;
      if (category === "backups") {
        const backups = getStore<BackupManifest[]>("backups", []);
        return backups.map((backup) => ({
          id: `backup_manifest::${backup.id}`,
          name: backup.filePath?.split("/").pop()
            || `backup-${backup.createdAt}.${backup.version}`,
          path: backup.filePath || "",
          size: backup.fileSize,
          createdAt: backup.createdAt,
          category: "backups",
          hasThumbnail: false,
          missing: !backup.filePath,
        })) as T;
      }
      return [] as T;
    }
    case "open_files_page_entry":
    case "reveal_files_page_entry":
      return undefined as T;
    case "cleanup_missing_files_page_entry": {
      const entryId = (args as { entryId?: string })?.entryId;
      if (entryId?.startsWith("backup_manifest::")) {
        const backupId = entryId.slice("backup_manifest::".length);
        const backups = getStore<BackupManifest[]>("backups", []);
        setStore(
          "backups",
          backups.filter((b) => b.id !== backupId),
        );
      }
      return undefined as T;
    }

    // ── Phase 2: Program Policies ─────────────────────────────────────
    case "list_program_policies":
      return getStore<ProgramPolicy[]>("program_policies", []) as T;
    case "get_program_policies":
      return getStore<ProgramPolicy[]>("program_policies", []) as T;
    case "save_program_policy": {
      const sppList = getStore<ProgramPolicy[]>("program_policies", []);
      const sppInput = (args as { input?: SaveProgramPolicyInput }).input
        ?? ({} as SaveProgramPolicyInput);
      const sppIdx = sppList.findIndex(
        (p) => p.programName === sppInput.programName,
      );
      if (sppIdx >= 0) {
        sppList[sppIdx] = {
          ...sppList[sppIdx],
          allowedProviderIdsJson: JSON.stringify(
            sppInput.allowedProviderIds ?? [],
          ),
          allowedModelIdsJson: JSON.stringify(sppInput.allowedModelIds ?? []),
          defaultProviderId: sppInput.defaultProviderId,
          defaultModelId: sppInput.defaultModelId,
          rateLimitPerMinute: sppInput.rateLimitPerMinute,
        };
        setStore("program_policies", sppList);
        return sppList[sppIdx] as T;
      }
      const sppNew: ProgramPolicy = {
        id: genId(),
        programName: sppInput.programName,
        allowedProviderIdsJson: JSON.stringify(
          sppInput.allowedProviderIds ?? [],
        ),
        allowedModelIdsJson: JSON.stringify(sppInput.allowedModelIds ?? []),
        defaultProviderId: sppInput.defaultProviderId,
        defaultModelId: sppInput.defaultModelId,
        rateLimitPerMinute: sppInput.rateLimitPerMinute,
      };
      sppList.push(sppNew);
      setStore("program_policies", sppList);
      return sppNew as T;
    }
    case "create_program_policy": {
      const pps = getStore<ProgramPolicy[]>("program_policies", []);
      const ppInput = args as {
        programName?: string;
        allowedProviderIds?: string[];
        allowedModelIds?: string[];
      };
      const pp: ProgramPolicy = {
        id: genId(),
        programName: ppInput.programName ?? "",
        allowedProviderIdsJson: JSON.stringify(
          ppInput.allowedProviderIds ?? [],
        ),
        allowedModelIdsJson: JSON.stringify(ppInput.allowedModelIds ?? []),
      };
      pps.push(pp);
      setStore("program_policies", pps);
      return pp as T;
    }
    case "update_program_policy": {
      const pps2 = getStore<ProgramPolicy[]>("program_policies", []);
      const { id, ...ppInput } = args as {
        id?: string;
        programName?: string;
        allowedProviderIds?: string[];
        allowedModelIds?: string[];
        defaultProviderId?: string;
        defaultModelId?: string;
        rateLimitPerMinute?: number;
      };
      const ppi = pps2.findIndex((p) => p.id === id);
      if (ppi >= 0) {
        if (ppInput.programName !== undefined) {
          pps2[ppi].programName = ppInput.programName;
        }
        if (ppInput.allowedProviderIds !== undefined) {
          pps2[ppi].allowedProviderIdsJson = JSON.stringify(
            ppInput.allowedProviderIds,
          );
        }
        if (ppInput.allowedModelIds !== undefined) {
          pps2[ppi].allowedModelIdsJson = JSON.stringify(
            ppInput.allowedModelIds,
          );
        }
        if (ppInput.defaultProviderId !== undefined) {
          pps2[ppi].defaultProviderId = ppInput.defaultProviderId;
        }
        if (ppInput.defaultModelId !== undefined) {
          pps2[ppi].defaultModelId = ppInput.defaultModelId;
        }
        if (ppInput.rateLimitPerMinute !== undefined) {
          pps2[ppi].rateLimitPerMinute = ppInput.rateLimitPerMinute;
        }
        setStore("program_policies", pps2);
        return pps2[ppi] as T;
      }
      return undefined as T;
    }
    case "delete_program_policy": {
      const pps3 = getStore<ProgramPolicy[]>("program_policies", []);
      setStore(
        "program_policies",
        pps3.filter((p) => p.id !== (args as { id?: string })?.id),
      );
      return undefined as T;
    }

    // ── Phase 2: Gateway Diagnostics & Templates ──────────────────────
    case "get_gateway_diagnostics":
      return [
        {
          id: "1",
          category: "port",
          status: "ok",
          message: "Gateway port is available",
          createdAt: nowTs(),
        },
        {
          id: "2",
          category: "auth",
          status: "ok",
          message: "Authentication configured",
          createdAt: nowTs(),
        },
        {
          id: "3",
          category: "proxy",
          status: "ok",
          message: "Proxy settings valid",
          createdAt: nowTs(),
        },
        {
          id: "4",
          category: "provider_latency",
          status: "warning",
          message: "No providers configured",
          createdAt: nowTs(),
        },
      ] as T;
    case "list_gateway_templates":
      return getStore("gateway_templates", [
        {
          id: "tpl-cursor",
          name: "Cursor IDE",
          target: "cursor",
          format: "json",
          content: '{\n  "openai.apiKey": "{{key}}",\n  "openai.apiBaseUrl": "http://localhost:{{port}}/v1"\n}',
          copyHint: i18n.t("browserMock.copyHintCursor"),
          created_at: nowTs(),
          updated_at: nowTs(),
        },
        {
          id: "tpl-vscode",
          name: "VS Code Continue",
          target: "vscode",
          format: "json",
          content:
            '{\n  "models": [{\n    "provider": "openai",\n    "apiBase": "http://localhost:{{port}}/v1",\n    "apiKey": "{{key}}"\n  }]\n}',
          copyHint: i18n.t("browserMock.copyHintContinue"),
          created_at: nowTs(),
          updated_at: nowTs(),
        },
        {
          id: "tpl-claude",
          name: "Claude Code CLI",
          target: "claude_code",
          format: "text",
          content: "ANTHROPIC_BASE_URL=http://localhost:{{port}}/v1\nANTHROPIC_AUTH_TOKEN={{key}}",
          copyHint: i18n.t("browserMock.copyHintEnv"),
          created_at: nowTs(),
          updated_at: nowTs(),
        },
        {
          id: "tpl-openai",
          name: "OpenAI Compatible",
          target: "openai_compatible",
          format: "text",
          content: "API Base: http://localhost:{{port}}/v1\nAPI Key: {{key}}",
          copyHint: i18n.t("browserMock.copyHintOpenAI"),
          created_at: nowTs(),
          updated_at: nowTs(),
        },
      ]) as T;
    case "create_gateway_template": {
      const gts = getStore<Record<string, unknown>[]>("gateway_templates", []);
      const gt = {
        id: genId(),
        ...(args as Record<string, unknown>),
        created_at: nowTs(),
        updated_at: nowTs(),
      };
      gts.push(gt);
      setStore("gateway_templates", gts);
      return gt as T;
    }
    case "delete_gateway_template": {
      const gts2 = getStore<Record<string, unknown>[]>("gateway_templates", []);
      setStore(
        "gateway_templates",
        gts2.filter((g) => g.id !== (args as Record<string, unknown>)?.id),
      );
      return undefined as T;
    }
    case "copy_gateway_template": {
      const cgtList = getStore<Record<string, unknown>[]>(
        "gateway_templates",
        [],
      );
      const cgtMatch = cgtList.find(
        (t) => t.id === (args as Record<string, unknown>)?.templateId,
      );
      return (cgtMatch?.content
        ?? "# Gateway Template Configuration\n\nNo template found.") as T;
    }
    case "apply_gateway_template":
      return { success: true, applied_at: nowTs() } as T;

    // ── Phase 2: Desktop Integration ──────────────────────────────────
    case "get_desktop_capabilities":
      return [
        { key: "tray", supported: false },
        { key: "global_shortcut", supported: true },
        { key: "protocol_handler", supported: false },
        { key: "mini_window", supported: false },
        { key: "notification", supported: "Notification" in globalThis },
      ] as T;
    case "get_window_state":
      return {
        width: globalThis.innerWidth ?? 1280,
        height: globalThis.innerHeight ?? 800,
        focused: true,
        fullscreen: false,
      } as T;
    case "send_desktop_notification": {
      if (
        typeof Notification !== "undefined"
        && Notification.permission === "granted"
      ) {
        new Notification((args as { title?: string })?.title ?? "AxAgent", {
          body: (args as { body?: string })?.body ?? "",
        });
      }
      return undefined as T;
    }
    case "set_always_on_top":
      return undefined as T;
    case "set_close_to_tray":
      return undefined as T;
    case "apply_startup_settings":
      return undefined as T;
    case "set_tray_actions":
      return undefined as T;
    case "handle_protocol_launch":
      return undefined as T;

    // ── Phase 2: Workspace Snapshot ────────────────────────────────────
    case "get_workspace_snapshot":
      return {
        conversations: [],
        providers: [],
        settings: {},
        captured_at: nowTs(),
      } as T;
    case "update_workspace_snapshot":
      return undefined as T;

    // ── Proxy Test ────────────────────────────────────────────────────────
    case "test_proxy": {
      const addr = (args as Record<string, unknown>)?.proxyAddress;
      if (!addr) {
        return { ok: false, error: "No address" } as T;
      }
      await new Promise((r) => setTimeout(r, 500));
      return {
        ok: true,
        latency_ms: 120 + Math.floor(Math.random() * 200),
      } as T;
    }

    // ── Skills ────────────────────────────────────────────────────────
    case "list_skills":
      return [
        {
          name: "superpowers:brainstorming",
          description: "You MUST use this before any creative work",
          author: "AxAgent",
          version: "1.0.0",
          source: "builtin",
          sourcePath: "builtin://superpowers-brainstorming",
          enabled: true,
          hasUpdate: false,
          userInvocable: true,
          argumentHint: null,
          whenToUse: null,
          group: "superpowers",
          frontend: null,
        },
        {
          name: "superpowers:systematic-debugging",
          description: "Use when encountering any bug, test failure, or unexpected behavior",
          author: "AxAgent",
          version: "1.0.0",
          source: "builtin",
          sourcePath: "builtin://superpowers-debugging",
          enabled: true,
          hasUpdate: false,
          userInvocable: true,
          argumentHint: null,
          whenToUse: null,
          group: "superpowers",
          frontend: null,
        },
        {
          name: "superpowers:writing-plans",
          description: "Use when you have a spec or requirements for a multi-step task",
          author: "AxAgent",
          version: "1.0.0",
          source: "builtin",
          sourcePath: "builtin://superpowers-writing-plans",
          enabled: true,
          hasUpdate: false,
          userInvocable: true,
          argumentHint: null,
          whenToUse: null,
          group: "superpowers",
          frontend: null,
        },
        {
          name: "superpowers:test-driven-development",
          description: "Use when implementing any feature or bugfix, before writing implementation code",
          author: "AxAgent",
          version: "1.0.0",
          source: "builtin",
          sourcePath: "builtin://superpowers-tdd",
          enabled: true,
          hasUpdate: false,
          userInvocable: true,
          argumentHint: null,
          whenToUse: null,
          group: "superpowers",
          frontend: null,
        },
      ] as T;

    case "get_skill":
      return {
        info: {
          name: (args as Record<string, unknown>)?.name || "example",
          description: "Example skill",
          source: "axagent",
          sourcePath: "/mock/path",
          enabled: true,
          hasUpdate: false,
          userInvocable: true,
        },
        content: "# Example Skill\n\nThis is a mock skill for browser preview.",
        files: ["SKILL.md"],
        manifest: null,
      } as T;
      break;

    case "toggle_skill":
      return undefined as T;

    case "install_skill":
      return ((args as Record<string, unknown>)?.source
        || "installed-skill") as T;

    case "uninstall_skill":
      return undefined as T;

    case "uninstall_skill_group":
      return undefined as T;

    case "open_skills_dir":
      return undefined as T;

    case "open_skill_dir":
      return undefined as T;

    case "search_marketplace":
      return [] as T;

    case "check_skill_updates":
      return [] as T;

    case "get_webdav_sync_status":
      return { status: "disabled", lastSync: null, error: null } as T;

    case "restart_webdav_sync":
      return undefined as T;

    // ── Workflow Templates ────────────────────────────────────────────
    case "seed_preset_templates": {
      const existingTemplates = getStore<Record<string, unknown>[]>(
        "workflow_templates",
        [],
      );
      if (existingTemplates.length > 0) {
        return existingTemplates.length as T;
      }
      // 与后端 opc_workflows 种子化保持同步（共 86 个预设工作流）
      // 字段命名遵循后端 DTO（snake_case），nodes/edges 留空仅用于展示
      const presetTemplates = makePresetWorkflowTemplates();
      setStore("workflow_templates", presetTemplates);
      return presetTemplates.length as T;
    }
    case "list_workflow_templates": {
      const is_preset = (args as { is_preset?: boolean })?.is_preset;
      let templates = getStore<WorkflowTemplate[]>("workflow_templates", []);
      if (is_preset !== undefined) {
        templates = templates.filter((t) => t.is_preset === is_preset);
      }
      return templates as T;
    }

    // ── Gateway Links ─────────────────────────────────────────────────
    case "list_gateway_links":
      return getStore("gateway_links", []) as T;

    // ── Workflow Templates ────────────────────────────────────────────
    case "get_workflow_template": {
      const id = (args as { id?: string })?.id;
      const templates = getStore<WorkflowTemplate[]>("workflow_templates", []);
      return (templates.find((t) => t.id === id) || null) as T;
    }
    case "create_workflow_template": {
      const input = (args as { input?: CreateWorkflowTemplateInput }).input ?? {};
      const newId = genId();
      const now = nowTs();
      const template: WorkflowTemplate = {
        id: newId,
        name: input.name || "Unnamed Workflow",
        description: input.description || "",
        icon: "Bot",
        tags: input.tags || [],
        version: 1,
        is_preset: false,
        is_editable: true,
        is_public: false,
        trigger_config: { type: "manual", config: {} },
        nodes: input.nodes?.length
          ? input.nodes
          : [
            {
              id: genId(),
              type: "trigger",
              label: i18n.t("browserMock.triggerLabel"),
              config: { trigger_type: "manual" },
              position: { x: 100, y: 100 },
            },
          ],
        edges: input.edges || [],
        created_at: now,
        updated_at: now,
      };
      const templates = getStore<WorkflowTemplate[]>("workflow_templates", []);
      templates.push(template);
      setStore("workflow_templates", templates);
      return newId as T;
    }
    case "update_workflow_template": {
      const updateId = (args as { id?: string }).id;
      const updateInput = (args as { input?: UpdateWorkflowTemplateInput }).input ?? {};
      const templates = getStore<WorkflowTemplate[]>("workflow_templates", []);
      const idx = templates.findIndex((t) => t.id === updateId);
      if (idx >= 0) {
        if (updateInput.name !== undefined) {
          templates[idx].name = updateInput.name;
        }
        if (updateInput.description !== undefined) {
          templates[idx].description = updateInput.description;
        }
        if (updateInput.tags !== undefined) {
          templates[idx].tags = updateInput.tags;
        }
        if (updateInput.nodes !== undefined) {
          templates[idx].nodes = updateInput.nodes;
        }
        if (updateInput.edges !== undefined) {
          templates[idx].edges = updateInput.edges;
        }
        templates[idx].updated_at = nowTs();
        setStore("workflow_templates", templates);
      }
      return true as T;
    }
    case "delete_workflow_template": {
      const deleteId = (args as { id?: string }).id;
      const templates = getStore<WorkflowTemplate[]>("workflow_templates", []);
      setStore(
        "workflow_templates",
        templates.filter((t) => t.id !== deleteId),
      );
      return undefined as T;
    }

    // Platform / Message Channel commands
    case "get_platform_config": {
      return (getStore<PlatformConfig | null>("platform_config", null) ?? {
        telegram_enabled: false,
        telegram_bot_token: null,
        telegram_webhook_url: null,
        telegram_webhook_secret: null,
        telegram_allowed_users: null,
        discord_enabled: false,
        discord_bot_token: null,
        discord_webhook_url: null,
        discord_allowed_channels: null,
        slack_enabled: false,
        slack_bot_token: null,
        slack_signing_secret: null,
        slack_workspace_id: null,
        slack_app_token: null,
        whatsapp_enabled: false,
        whatsapp_phone_number_id: null,
        whatsapp_access_token: null,
        whatsapp_business_account_id: null,
        whatsapp_webhook_verify_token: null,
        whatsapp_api_version: null,
        wechat_enabled: false,
        wechat_app_id: null,
        wechat_app_secret: null,
        wechat_token: null,
        wechat_encoding_aes_key: null,
        wechat_original_id: null,
        wechat_mode: null,
        feishu_enabled: false,
        feishu_app_id: null,
        feishu_app_secret: null,
        feishu_verification_token: null,
        feishu_encrypt_key: null,
        qq_enabled: false,
        qq_bot_app_id: null,
        qq_bot_token: null,
        qq_bot_secret: null,
        dingtalk_enabled: false,
        dingtalk_app_key: null,
        dingtalk_app_secret: null,
        dingtalk_agent_id: null,
        dingtalk_robot_code: null,
        api_server_enabled: false,
        api_server_port: 8080,
        auto_sync_messages: false,
        max_history_per_session: 100,
      }) as T;
    }
    case "update_platform_config": {
      const input = args as Partial<PlatformConfig>;
      const existing = getStore<PlatformConfig | null>("platform_config", null)
        ?? ({} as PlatformConfig);
      const merged = { ...existing, ...input };
      setStore("platform_config", merged);
      return undefined as T;
    }
    case "get_platform_statuses": {
      const config = getStore<PlatformConfig | null>("platform_config", null);
      if (!config) {
        return [] as T;
      }
      const keys: { key: keyof PlatformConfig; name: string }[] = [
        { key: "telegram_enabled", name: "Telegram" },
        { key: "discord_enabled", name: "Discord" },
        { key: "slack_enabled", name: "Slack" },
        { key: "whatsapp_enabled", name: "WhatsApp" },
        { key: "wechat_enabled", name: "WeChat" },
        { key: "feishu_enabled", name: "Feishu" },
        { key: "qq_enabled", name: "QQ" },
        { key: "dingtalk_enabled", name: "DingTalk" },
      ];
      return keys.map(({ key, name }) => ({
        name,
        enabled: !!config[key],
        connected: false,
        last_activity: null,
        active_sessions: 0,
      })) as T;
    }
    case "reconcile_platforms": {
      return { started: [], stopped: [], errors: [] } as T;
    }
    case "get_active_sessions": {
      return getStore<PlatformSession[]>("platform_sessions", []) as T;
    }
    case "create_platform_session": {
      const input = args as { platform: string; chat_id: string };
      const sessions = getStore<PlatformSession[]>("platform_sessions", []);
      const session: PlatformSession = {
        session_id: `mock-${input.platform}-${Date.now()}`,
        platform: input.platform,
        user_id: input.chat_id,
        username: null,
        is_active: true,
        last_activity: Date.now(),
      };
      sessions.push(session);
      setStore("platform_sessions", sessions);
      return session as T;
    }
    case "deactivate_platform_session": {
      const input = args as { sessionId: string };
      const sessions = getStore<PlatformSession[]>("platform_sessions", []);
      setStore(
        "platform_sessions",
        sessions.map((s) => s.session_id === input.sessionId ? { ...s, is_active: false } : s),
      );
      return undefined as T;
    }
    case "send_platform_message": {
      return { ok: true, message_id: `mock-msg-${Date.now()}` } as T;
    }
    case "process_telegram_message":
    case "process_discord_message":
    case "process_wechat_message":
    case "process_feishu_message":
    case "process_qq_message":
    case "process_dingtalk_message":
    case "process_slack_message":
    case "process_whatsapp_message": {
      return { success: true, reply_sent: false } as T;
    }
    case "start_api_server": {
      setStore("api_server_running", true);
      return { port: (args as { port?: number }).port ?? 8080 } as T;
    }
    case "stop_api_server": {
      setStore("api_server_running", false);
      return undefined as T;
    }

    // ── Plugins (OpenClaw) ─────────────────────────────────────────────
    case "plugin_list": {
      const plugins = getStore<Array<Record<string, unknown>>>("plugins", []);
      return plugins as T;
    }
    case "plugin_validate_source": {
      const source = (args?.source as string) || "";
      return {
        name: source.split("/").pop() || source,
        version: "0.0.0",
        description: `Plugin from ${source}`,
        permissions: [],
        default_enabled: true,
        hooks: {},
        tools: [],
        mcp_servers: [],
        skills: [],
      } as T;
    }
    case "plugin_install": {
      const plugins = getStore<Array<Record<string, unknown>>>("plugins", []);
      const source = (args?.source as string) || "";
      const id = `plugin-${plugins.length + 1}`;
      plugins.push({
        id,
        name: source.split("/").pop() || source,
        version: "0.0.0",
        description: `Plugin from ${source}`,
        kind: "openclaw",
        enabled: true,
        tool_names: [],
        mcp_server_names: [],
        skill_names: [],
      });
      setStore("plugins", plugins);
      return {
        plugin_id: id,
        version: "0.0.0",
        install_path: `/mock/plugins/${id}`,
      } as T;
    }
    case "plugin_enable":
    case "plugin_disable": {
      const allPlugins = getStore<Array<Record<string, unknown>>>(
        "plugins",
        [],
      );
      const pluginId = (args?.pluginId as string) || "";
      const idx = allPlugins.findIndex((p) => p.id === pluginId);
      if (idx !== -1) {
        allPlugins[idx] = {
          ...allPlugins[idx],
          enabled: cmd === "plugin_enable",
        };
        setStore("plugins", allPlugins);
      }
      return undefined as T;
    }
    case "plugin_uninstall": {
      let allPlugins = getStore<Array<Record<string, unknown>>>("plugins", []);
      const pluginId = (args?.pluginId as string) || "";
      allPlugins = allPlugins.filter((p) => p.id !== pluginId);
      setStore("plugins", allPlugins);
      return undefined as T;
    }
    case "plugin_update": {
      return {
        plugin_id: (args?.pluginId as string) || "",
        version: "0.0.0",
        install_path: "",
      } as T;
    }

    // ── Agent Profiles (mock) ──────────────────────────────────────
    case "list_agent_profiles":
    case "list_agent_roles":
      return [] as T;

    // ── Dashboard Plugins (mock) ────────────────────────────────────
    case "dashboard_list_plugins":
      return [] as T;

    // ── Prompt Templates (mock) ─────────────────────────────────────
    case "list_prompt_templates":
      return [] as T;

    // ── PTY Terminal (mock) ──────────────────────────────────────────
    case "pty_create_session":
      return `pty-mock-${Date.now()}` as T;
    case "pty_write":
    case "pty_resize":
    case "pty_kill_session":
    case "pty_remove_session":
    case "pty_analyze_output":
    case "pty_clear_output":
      return null as T;

    // ── NL-to-Workflow ────────────────────────────────────────────────
    case "generate_workflow_from_prompt": {
      return {
        nodes: [
          {
            id: "trigger-1",
            type: "trigger",
            label: i18n.t("browserMock.triggerLabel"),
            config: { trigger_type: "manual" },
            position: { x: 100, y: 100 },
          },
          {
            id: "action-1",
            type: "tool",
            label: i18n.t("browserMock.executeLabel"),
            config: { tool_name: "mock_tool" },
            position: { x: 300, y: 100 },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "action-1" },
        ],
        explanation: i18n.t("browserMock.nlWorkflowExplanation", {
          prompt: (args as { prompt?: string })?.prompt ?? "",
        }),
      } as T;
    }

    default: {
      console.warn(`[BrowserMock] Unhandled command: ${cmd}`, args);
      // SAFE: browser mock fallback for unhandled commands — returns empty placeholder matching generic T
      if (cmd.startsWith("list_") || cmd.endsWith("_list") || cmd.includes("_list_") || cmd.endsWith("s")) {
        return [] as unknown as T;
      }
      if (cmd.startsWith("get_")) {
        return {} as unknown as T;
      }
      return undefined as T;
    }
  }
}
