import { useState, useEffect } from "react";
import { invoke } from "@/lib/invoke";
import { useTranslation } from "react-i18next";
import {
  Card, Table, Statistic, Row, Col, Tabs, Tag, Button, Space,
  Typography, Empty, Spin, Badge, Progress, Timeline, Tooltip,
} from "antd";
import {
  DollarOutlined, TeamOutlined, ProjectOutlined, FileTextOutlined,
  RiseOutlined, CheckCircleOutlined, ClockCircleOutlined,
} from "@ant-design/icons";

const { Title, Text } = Typography;

// ── 类型 ─────────────────────────────────────────────────────────

interface Invoice {
  id: string; customer_id: string; invoice_number: string;
  status: string; total: number; currency: string;
  due_at: number | null; created_at: number;
}

interface Customer {
  id: string; name: string; email: string; company: string | null;
  status: string; total_revenue: number; invoice_count: number;
}

interface Project {
  id: string; title: string; status: string;
  budget: number | null; deadline: number | null;
}

// ── 主页面 ───────────────────────────────────────────────────────

export function OpcPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState("dashboard");

  return (
    <div style={{ padding: 24, height: "100%", overflow: "auto" }}>
      <Title level={3} style={{ marginBottom: 16 }}>
        <FileTextOutlined style={{ marginRight: 8 }} />
        OPC — 一人公司管理面板
      </Title>
      <Tabs activeKey={tab} onChange={setTab} items={[
        { key: "dashboard", label: <span><RiseOutlined /> 仪表盘</span>, children: <DashboardTab /> },
        { key: "invoices", label: <span><DollarOutlined /> 发票</span>, children: <InvoicesTab /> },
        { key: "customers", label: <span><TeamOutlined /> 客户</span>, children: <CustomersTab /> },
        { key: "projects", label: <span><ProjectOutlined /> 项目</span>, children: <ProjectsTab /> },
      ]} />
    </div>
  );
}

// ── 仪表盘 ───────────────────────────────────────────────────────

function DashboardTab() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    invoices: Invoice[]; customers: Customer[]; projects: Project[];
  }>({ invoices: [], customers: [], projects: [] });

  useEffect(() => {
    Promise.all([
      invoke<Invoice[]>("opc_list_invoices", { filter: { limit: 5 } }),
      invoke<Customer[]>("opc_list_customers", { filter: { limit: 5 } }),
      invoke<Project[]>("opc_list_projects", { filter: { limit: 5 } }),
    ]).then(([invoices, customers, projects]) => {
      setData({ invoices, customers, projects });
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <Spin size="large" style={{ display: "block", margin: "80px auto" }} />;

  const totalRevenue = data.invoices
    .filter((i) => i.status === "paid")
    .reduce((s, i) => s + i.total, 0);
  const pendingInvoices = data.invoices.filter((i) => i.status === "sent" || i.status === "overdue").length;
  const activeProjects = data.projects.filter((p) => p.status === "active").length;

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card size="small"><Statistic title="总收入" value={totalRevenue} prefix="¥" precision={2} /></Card>
        </Col>
        <Col span={6}>
          <Card size="small"><Statistic title="待处理发票" value={pendingInvoices} prefix={<ClockCircleOutlined />} valueStyle={{ color: pendingInvoices > 0 ? "#faad14" : undefined }} /></Card>
        </Col>
        <Col span={6}>
          <Card size="small"><Statistic title="活跃客户" value={data.customers.filter((c) => c.status === "active").length} prefix={<TeamOutlined />} /></Card>
        </Col>
        <Col span={6}>
          <Card size="small"><Statistic title="活跃项目" value={activeProjects} prefix={<ProjectOutlined />} /></Card>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col span={12}>
          <Card title="最近发票" size="small">
            {data.invoices.length === 0 ? <Empty description="暂无发票" /> : (
              <Timeline items={data.invoices.slice(0, 5).map((inv) => ({
                color: inv.status === "paid" ? "green" : inv.status === "overdue" ? "red" : "blue",
                children: <>{inv.invoice_number} — ¥{inv.total.toFixed(2)} <Tag>{inv.status}</Tag></>,
              }))} />
            )}
          </Card>
        </Col>
        <Col span={12}>
          <Card title="最近项目" size="small">
            {data.projects.length === 0 ? <Empty description="暂无项目" /> : (
              <Timeline items={data.projects.slice(0, 5).map((p) => ({
                color: p.status === "completed" ? "green" : p.status === "active" ? "blue" : "gray",
                children: <>{p.title} <Tag>{p.status}</Tag></>,
              }))} />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}

// ── 发票列表 ─────────────────────────────────────────────────────

const STATUS_MAP: Record<string, { color: string; label: string }> = {
  draft: { color: "default", label: "草稿" },
  sent: { color: "blue", label: "已发送" },
  paid: { color: "green", label: "已收款" },
  overdue: { color: "red", label: "逾期" },
  cancelled: { color: "default", label: "已取消" },
  refunded: { color: "orange", label: "已退款" },
};

function InvoicesTab() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    invoke<Invoice[]>("opc_list_invoices", { filter: {} })
      .then(setInvoices).catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const columns = [
    { title: "编号", dataIndex: "invoice_number", key: "number" },
    { title: "金额", key: "total", render: (_: unknown, r: Invoice) => `¥${r.total.toFixed(2)}` },
    { title: "状态", key: "status", render: (_: unknown, r: Invoice) => {
      const s = STATUS_MAP[r.status] || { color: "default", label: r.status };
      return <Tag color={s.color}>{s.label}</Tag>;
    }},
    { title: "到期日", key: "due", render: (_: unknown, r: Invoice) => r.due_at ? new Date(r.due_at * 1000).toLocaleDateString() : "-" },
    { title: "创建时间", key: "created", render: (_: unknown, r: Invoice) => new Date(r.created_at * 1000).toLocaleString() },
  ];

  return (
    <Card extra={<Button type="primary" size="small" icon={<DollarOutlined />} onClick={() => alert("新建发票 (待前端实现)")}>新建</Button>}>
      <Table dataSource={invoices} columns={columns} rowKey="id" loading={loading} size="small" pagination={{ pageSize: 20 }} />
    </Card>
  );
}

// ── 客户列表 ─────────────────────────────────────────────────────

const CUST_STATUS: Record<string, { color: string; label: string }> = {
  lead: { color: "default", label: "线索" },
  prospect: { color: "blue", label: "潜在" },
  active: { color: "green", label: "活跃" },
  inactive: { color: "default", label: "非活跃" },
  churned: { color: "red", label: "流失" },
};

function CustomersTab() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    invoke<Customer[]>("opc_list_customers", { filter: {} })
      .then(setCustomers).catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    { title: "名称", dataIndex: "name", key: "name" },
    { title: "邮箱", dataIndex: "email", key: "email" },
    { title: "公司", dataIndex: "company", key: "company", render: (v: string | null) => v || "-" },
    { title: "状态", key: "status", render: (_: unknown, r: Customer) => {
      const s = CUST_STATUS[r.status] || { color: "default", label: r.status };
      return <Tag color={s.color}>{s.label}</Tag>;
    }},
    { title: "累计消费", key: "revenue", render: (_: unknown, r: Customer) => `¥${r.total_revenue.toFixed(2)}` },
    { title: "发票数", dataIndex: "invoice_count", key: "count", width: 80 },
  ];

  return (
    <Card>
      <Table dataSource={customers} columns={columns} rowKey="id" loading={loading} size="small" pagination={{ pageSize: 20 }} />
    </Card>
  );
}

// ── 项目列表 ─────────────────────────────────────────────────────

const PROJ_STATUS: Record<string, { color: string; label: string }> = {
  planning: { color: "blue", label: "规划中" },
  active: { color: "green", label: "进行中" },
  paused: { color: "orange", label: "暂停" },
  completed: { color: "default", label: "已完成" },
  cancelled: { color: "red", label: "已取消" },
};

function ProjectsTab() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    invoke<Project[]>("opc_list_projects", { filter: {} })
      .then(setProjects).catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    { title: "项目名称", dataIndex: "title", key: "title" },
    { title: "状态", key: "status", render: (_: unknown, r: Project) => {
      const s = PROJ_STATUS[r.status] || { color: "default", label: r.status };
      return <Tag color={s.color}>{s.label}</Tag>;
    }},
    { title: "预算", key: "budget", render: (_: unknown, r: Project) => r.budget ? `¥${r.budget.toFixed(2)}` : "-" },
    { title: "截止日期", key: "deadline", render: (_: unknown, r: Project) => r.deadline ? new Date(r.deadline * 1000).toLocaleDateString() : "-" },
  ];

  return (
    <Card>
      <Table dataSource={projects} columns={columns} rowKey="id" loading={loading} size="small" pagination={{ pageSize: 20 }} />
    </Card>
  );
}
