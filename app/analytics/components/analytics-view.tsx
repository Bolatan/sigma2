"use client";

import { useEffect, useState } from "react";
import { getAnalytics } from "@/app/analytics/actions/get-analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface AnalyticsData {
  metrics: {
    totalResponses: number;
    avgCompletionRate: number;
    avgResponseTime: number;
  };
  timeSeriesData: {
    date: string;
    responses: number;
    completionRate: number;
    avgTime: number;
  }[];
  surveyComparison: {
    surveyTitle: string;
    responses: number;
    completionRate: number;
    satisfaction: number;
  }[];
}

export default function AnalyticsView() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      const analyticsData = await getAnalytics();
      setData(analyticsData);
      setLoading(false);
    }
    fetchData();
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-bold">Analytics</h1>

      {loading ? (
        <div>Loading...</div>
      ) : !data ? (
        <div>No analytics data available.</div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Total Responses</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{data.metrics.totalResponses}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Average Completion Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{data.metrics.avgCompletionRate.toFixed(2)}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Average Response Time</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{data.metrics.avgResponseTime.toFixed(2)} mins</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Responses Over Time</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={data.timeSeriesData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="responses" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Survey Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Survey</TableHead>
                    <TableHead>Responses</TableHead>
                    <TableHead>Completion Rate</TableHead>
                    <TableHead>Satisfaction</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.surveyComparison.map((survey) => (
                    <TableRow key={survey.surveyTitle}>
                      <TableCell>{survey.surveyTitle}</TableCell>
                      <TableCell>{survey.responses}</TableCell>
                      <TableCell>{survey.completionRate.toFixed(2)}%</TableCell>
                      <TableCell>{survey.satisfaction}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}