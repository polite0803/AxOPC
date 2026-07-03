// SPDX-License-Identifier: AGPL-3.0-only

//! OPC 业务领域数据访问层
//!
//! 实现 opc-types 中定义的 Service trait，提供 SeaORM 完整的 CRUD。
//! 包含 Entity ↔ DTO 转换、状态机验证、JSON 字段序列化。

pub mod invoice_service;
pub mod customer_service;
pub mod project_service;
pub mod rules;

pub use invoice_service::DefaultInvoiceService;
pub use customer_service::DefaultCustomerService;
pub use project_service::DefaultProjectService;
