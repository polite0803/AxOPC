// SPDX-License-Identifier: AGPL-3.0-only

//! OPC 业务领域规则 — 注册到 BusinessRuleEngine 的预置规则集

use axagent_harness::business_rules::{
    amount_threshold_rule, BusinessRule,
};

/// 返回完整的 OPC 业务规则集合
pub fn opc_business_rules() -> Vec<BusinessRule> {
    vec![
        // 金额规则：单笔发票金额超过 10,000 需审批
        amount_threshold_rule(10_000.0),
        // 金额规则：客户累计收款超过 100,000 需审批
        amount_threshold_rule(100_000.0),
    ]
}
