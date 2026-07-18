// SPDX-License-Identifier: AGPL-3.0-only

export type ExpertCategory =
  // 通用业务分类（与 i18n expertCategory 一一对应）
  | "general"
  | "development"
  | "security"
  | "data"
  | "finance"
  | "devops"
  | "design"
  | "writing"
  | "business"
  // OPC 公司专属分类（opc_setup 种子化写入，需与后端 CHECK 约束白名单同步）
  | "opc-company"
  | "opc-experts";

export const EXPERT_CATEGORY_KEYS = [
  "general",
  "development",
  "security",
  "data",
  "finance",
  "devops",
  "design",
  "writing",
  "business",
  "opc-company",
  "opc-experts",
] as const;

export type ExpertCategoryKey = (typeof EXPERT_CATEGORY_KEYS)[number];

