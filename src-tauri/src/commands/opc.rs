// SPDX-License-Identifier: AGPL-3.0-only

//! OPC 业务领域 Tauri 命令层
//!
//! 将 opc-dao 的 Service 暴露给前端 React 调用。

use crate::AppState;
use tauri::State;

use axagent_opc_dao::{
    DefaultCustomerService, DefaultInvoiceService, DefaultProjectService,
};
use axagent_opc_types::{
    CreateCustomerInput, CreateInvoiceInput, CreateProjectInput, CustomerFilter,
    CustomerService, InvoiceFilter, InvoiceService, InvoiceStatus, ProjectFilter,
    ProjectService, UpdateCustomerInput, UpdateInvoiceInput, UpdateProjectInput,
};

// ── Invoice Commands ──────────────────────────────────────────────

#[tauri::command]
pub async fn opc_create_invoice(
    state: State<'_, AppState>,
    input: CreateInvoiceInput,
) -> Result<axagent_opc_types::Invoice, String> {
    let svc = DefaultInvoiceService::new(state.harness.db().clone());
    svc.create_invoice(input).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_get_invoice(
    state: State<'_, AppState>,
    id: String,
) -> Result<axagent_opc_types::Invoice, String> {
    let svc = DefaultInvoiceService::new(state.harness.db().clone());
    svc.get_invoice(&id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_list_invoices(
    state: State<'_, AppState>,
    filter: InvoiceFilter,
) -> Result<Vec<axagent_opc_types::Invoice>, String> {
    let svc = DefaultInvoiceService::new(state.harness.db().clone());
    svc.list_invoices(filter).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_update_invoice(
    state: State<'_, AppState>,
    id: String,
    input: UpdateInvoiceInput,
) -> Result<axagent_opc_types::Invoice, String> {
    let svc = DefaultInvoiceService::new(state.harness.db().clone());
    svc.update_invoice(&id, input).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_delete_invoice(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    let svc = DefaultInvoiceService::new(state.harness.db().clone());
    svc.delete_invoice(&id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_transition_invoice(
    state: State<'_, AppState>,
    id: String,
    target_status: String,
) -> Result<axagent_opc_types::Invoice, String> {
    let status = InvoiceStatus::from_str(&target_status)
        .ok_or_else(|| format!("invalid invoice status: {target_status}"))?;
    let svc = DefaultInvoiceService::new(state.harness.db().clone());
    svc.transition_status(&id, status).await.map_err(|e| e.to_string())
}

// ── Customer Commands ─────────────────────────────────────────────

#[tauri::command]
pub async fn opc_create_customer(
    state: State<'_, AppState>,
    input: CreateCustomerInput,
) -> Result<axagent_opc_types::Customer, String> {
    let svc = DefaultCustomerService::new(state.harness.db().clone());
    svc.create_customer(input).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_get_customer(
    state: State<'_, AppState>,
    id: String,
) -> Result<axagent_opc_types::Customer, String> {
    let svc = DefaultCustomerService::new(state.harness.db().clone());
    svc.get_customer(&id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_list_customers(
    state: State<'_, AppState>,
    filter: CustomerFilter,
) -> Result<Vec<axagent_opc_types::Customer>, String> {
    let svc = DefaultCustomerService::new(state.harness.db().clone());
    svc.list_customers(filter).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_update_customer(
    state: State<'_, AppState>,
    id: String,
    input: UpdateCustomerInput,
) -> Result<axagent_opc_types::Customer, String> {
    let svc = DefaultCustomerService::new(state.harness.db().clone());
    svc.update_customer(&id, input).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_delete_customer(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    let svc = DefaultCustomerService::new(state.harness.db().clone());
    svc.delete_customer(&id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_find_customer_by_email(
    state: State<'_, AppState>,
    email: String,
) -> Result<Option<axagent_opc_types::Customer>, String> {
    let svc = DefaultCustomerService::new(state.harness.db().clone());
    svc.find_by_email(&email).await.map_err(|e| e.to_string())
}

// ── Project Commands ──────────────────────────────────────────────

#[tauri::command]
pub async fn opc_create_project(
    state: State<'_, AppState>,
    input: CreateProjectInput,
) -> Result<axagent_opc_types::Project, String> {
    let svc = DefaultProjectService::new(state.harness.db().clone());
    svc.create_project(input).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_get_project(
    state: State<'_, AppState>,
    id: String,
) -> Result<axagent_opc_types::Project, String> {
    let svc = DefaultProjectService::new(state.harness.db().clone());
    svc.get_project(&id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_list_projects(
    state: State<'_, AppState>,
    filter: ProjectFilter,
) -> Result<Vec<axagent_opc_types::Project>, String> {
    let svc = DefaultProjectService::new(state.harness.db().clone());
    svc.list_projects(filter).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_update_project(
    state: State<'_, AppState>,
    id: String,
    input: UpdateProjectInput,
) -> Result<axagent_opc_types::Project, String> {
    let svc = DefaultProjectService::new(state.harness.db().clone());
    svc.update_project(&id, input).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn opc_delete_project(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    let svc = DefaultProjectService::new(state.harness.db().clone());
    svc.delete_project(&id).await.map_err(|e| e.to_string())
}
