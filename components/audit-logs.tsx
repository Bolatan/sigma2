"use client"
import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Search, Filter, Download, Eye } from "lucide-react"

interface AuditLog {
  timestamp: string
  event_message: string
}

export function AuditLogs() {
  const [searchTerm, setSearchTerm] = useState("")
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchLogs() {
      try {
        setLoading(true)
        const response = await fetch("/api/audit-logs")
        if (!response.ok) {
          throw new Error("Failed to fetch audit logs")
        }
        const data = await response.json()
        setLogs(data)
      } catch (error) {
        console.error(error)
      } finally {
        setLoading(false)
      }
    }
    fetchLogs()
  }, [])

  const parseAuditMessage = (message: string) => {
    const parts = message.split(",")
    const auditType = parts[0]?.split(":")[1]?.trim()
    const statementType = parts[3]?.trim()
    const objectType = parts[4]?.trim()
    const objectName = parts[5]?.trim()
    const statement = parts[7]?.trim()
    return {
      auditType,
      statementType,
      objectType,
      objectName,
      statement,
    }
  }

  const getActionBadgeColor = (action?: string) => {
    if (!action) return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
    if (action.includes("SELECT")) {
      return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
    }
    if (action.includes("INSERT") || action.includes("UPDATE") || action.includes("DELETE")) {
      return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
    }
    if (action.includes("CREATE") || action.includes("ALTER") || action.includes("DROP")) {
      return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"
    }
    return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
  }

  const formatAction = (action?: string) => {
    if (!action) return "Unknown"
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
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Statement</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : (
                logs
                  .filter((log) => log.event_message.toLowerCase().includes(searchTerm.toLowerCase()))
                  .map((log) => {
                    const parsed = parseAuditMessage(log.event_message)
                    return (
                      <TableRow key={log.timestamp}>
                        <TableCell className="font-mono text-sm">{new Date(log.timestamp).toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge className={getActionBadgeColor(parsed.statementType)}>
                            {formatAction(parsed.statementType)}
                          </Badge>
                        </TableCell>
                        <TableCell>{parsed.objectType}</TableCell>
                        <TableCell>{parsed.objectName}</TableCell>
                        <TableCell className="font-mono text-sm">{parsed.statement}</TableCell>
                      </TableRow>
                    )
                  })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
