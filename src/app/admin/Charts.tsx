"use client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function PlanActualChart({ data }: { data: { month: string; rencana: number; realisasi: number }[] }) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={3}>
          <CartesianGrid vertical={false} stroke="#dbe2d6" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: "#4a5a4f", fontSize: 12 }} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: "#7c8a80", fontSize: 12 }} allowDecimals={false} />
          <Tooltip cursor={{ fill: "#f1f4ef" }} contentStyle={{ borderRadius: 12, border: "1px solid #dbe2d6", fontSize: 13 }} formatter={(v, n) => [`${v} tamu`, n === "rencana" ? "Rencana (reservasi)" : "Realisasi (check-in)"]} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} formatter={(v) => (v === "rencana" ? "Rencana (reservasi)" : "Realisasi (check-in)")} />
          <Bar dataKey="rencana" fill="#cfdcc6" radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="realisasi" fill="#1f3d2b" radius={[4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
