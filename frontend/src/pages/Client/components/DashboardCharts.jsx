import React from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer as RechartsResponsive } from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

const DashboardCharts = ({ tickets = [], jobs = [], quotations = [], counts }) => {
  const ticketStatusData = [
    { name: 'Open', value: tickets.filter(t => ['open', 'pending'].includes(t.status?.toLowerCase())).length },
    { name: 'In Progress', value: tickets.filter(t => t.status?.toLowerCase().includes('progress')).length },
    { name: 'Done', value: tickets.filter(t => ['resolved', 'closed'].includes(t.status?.toLowerCase())).length },
    { name: 'Escalated', value: tickets.filter(t => t.status?.toLowerCase().includes('escalated')).length },
  ].filter(d => d.value > 0);

  const activitySparkData = [
    { time: 'Today', tickets: 3, jobs: 1 },
    { time: 'Yesterday', tickets: 5, jobs: 2 },
    // Derive from activityItems in parent
  ];

  return (
    <div className="charts-grid">
      <div className="chart-card glass-card">
        <h4>Tickets by Status</h4>
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie data={ticketStatusData} cx="50%" cy="50%" outerRadius={60} dataKey="value" label>
              {ticketStatusData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-card glass-card">
        <h4>Activity Trend</h4>
        <RechartsResponsiveContainer width="100%" height={200}>
          <LineChart data={activitySparkData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="time" axisLine={false} tickLine={false} />
            <YAxis hide />
            <Tooltip />
            <Line type="monotone" dataKey="tickets" stroke="#3b82f6" strokeWidth={3} dot={false} />
            <Line type="monotone" dataKey="jobs" stroke="#10b981" strokeWidth={3} dot={false} />
          </LineChart>
        </RechartsResponsiveContainer>
      </div>
    </div>
  );
};

export default DashboardCharts;

