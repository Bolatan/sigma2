"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"

type Log = {
  id: string
  created_at: string
  action: string
  details: Record<string, any>
  profiles: {
    full_name: string | null
    email: string | null
  } | null
}

export function AuditLogs() {
  const [logs, setLogs] = useState<Log[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    fetchLogs()
  }, [])

  const fetchLogs = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from("audit_log")
        .select(
          `
          id,
          created_at,
          action,
          details,
          profiles:user_id (
            full_name,
            email
          )
        `
        )
        .order("created_at", { ascending: false })
        .limit(100)

      if (error) throw error
      if (data) setLogs(data as any)
    } catch (error) {
      console.error("Error fetching audit logs:", error)
    } finally {
      setLoading(false)
    }
  }

  const formatAction = (action: string) => {
    return action
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit Logs</CardTitle>
        <CardDescription>A log of all administrative actions taken on the platform.</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p>Loading logs...</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>{new Date(log.created_at).toLocaleString()}</TableCell>
                  <TableCell>{log.profiles?.full_name || log.profiles?.email || "Unknown User"}</TableCell>
                  <TableCell>
                    <Badge>{formatAction(log.action)}</Badge>
                  </TableCell>
                  <TableCell>
                    <pre className="text-xs bg-muted p-2 rounded-md">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
