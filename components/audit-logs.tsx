"use client"
import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Search, Filter, Download, Eye } from "lucide-react"

export function AuditLogs() {
  const [searchTerm, setSearchTerm] = useState("")
  const [actionFilter, setActionFilter] = useState("all")
  const [userFilter, setUserFilter] = useState("all")

  // Mock audit log data
  const auditLogs = [
    {
      id: 1,
      timestamp: "2024-01-15 14:30:25",
      user: "john@company.com",
      action: "survey_created",
      resource: "Customer Satisfaction Survey",
      details: "Created new survey with 12 questions",
      ipAddress: "192.168.1.100",
      userAgent: "Chrome 120.0.0.0",
    },
    {
      id: 2,
      timestamp: "2024-01-15 14:25:12",
      user: "sarah@agency.com",
      action: "user_login",
      resource: "Authentication",
      details: "Successful login",
      ipAddress: "192.168.1.101",
      userAgent: "Firefox 121.0.0.0",
    },
    {
      id: 3,
      timestamp: "2024-01-15 14:20:45",
      user: "admin@platform.com",
      action: "user_role_changed",
      resource: "mike@client.com",
      details: "Changed role from client to agent",
      ipAddress: "192.168.1.102",
      userAgent: "Safari 17.2.0",
    },
    {
      id: 4,
      timestamp: "2024-01-15 14:15:33",
      user: "lisa@client2.com",
      action: "survey_response",
      resource: "Product Feedback Survey",
      details: "Submitted survey response",
      ipAddress: "192.168.1.103",
      userAgent: "Chrome 120.0.0.0",
    },
    {
      id: 5,
      timestamp: "2024-01-15 14:10:18",
      user: "john@company.com",
      action: "settings_updated",
      resource: "Platform Settings",
      details: "Updated email configuration",
      ipAddress: "192.168.1.100",
      userAgent: "Chrome 120.0.0.0",
    },
  ]

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case "user_login":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
      case "survey_created":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
      case "user_role_changed":
        return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"
      case "settings_updated":
        return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
      case "survey_response":
        return "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
    }
  }

  const formatAction = (action: string) => {
    return action
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Audit Logs</h2>
          <p className="text-muted-foreground">Track all user actions and system events</p>
        </div>
        <Button variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Export Logs
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity Log</CardTitle>
          <CardDescription>Comprehensive log of all platform activities</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 mb-6">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search logs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="w-40">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="user_login">Login</SelectItem>
                <SelectItem value="survey_created">Survey Created</SelectItem>
                <SelectItem value="user_role_changed">Role Changed</SelectItem>
                <SelectItem value="settings_updated">Settings</SelectItem>
                <SelectItem value="survey_response">Responses</SelectItem>
              </SelectContent>
            </Select>
            <Select value={userFilter} onValueChange={setUserFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Users" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Users</SelectItem>
                <SelectItem value="admin">Admins</SelectItem>
                <SelectItem value="agent">Agents</SelectItem>
                <SelectItem value="client">Clients</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>IP Address</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditLogs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="font-mono text-sm">{log.timestamp}</TableCell>
                  <TableCell>
                    <div className="font-medium">{log.user}</div>
                  </TableCell>
                  <TableCell>
                    <Badge className={getActionBadgeColor(log.action)}>{formatAction(log.action)}</Badge>
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{log.resource}</div>
                      <div className="text-sm text-muted-foreground">{log.details}</div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-sm">{log.ipAddress}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm">
                      <Eye className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
