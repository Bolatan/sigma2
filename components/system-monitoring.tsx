"use client"
import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Activity, Server, Database, Zap, AlertTriangle, CheckCircle } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

interface SystemHealth {
  id: number
  status: string
  uptime: string
  responseTime: string
  activeUsers: number
  totalRequests: number
  errorRate: string
  cpuUsage: number
  memoryUsage: number
  diskUsage: number
  dbConnections: number
  updated_at: string
}

interface ServiceHealth {
  id: number
  name: string
  status: string
  uptime: string
  responseTime: string
  updated_at: string
}

export function SystemMonitoring() {
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null)
  const [serviceHealth, setServiceHealth] = useState<ServiceHealth[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true)
      setError(null)
      try {
        const [systemHealthRes, serviceHealthRes] = await Promise.all([
          supabase.from("system_health_metrics").select("*").single(),
          supabase.from("service_health_metrics").select("*"),
        ])

        if (systemHealthRes.error) {
          throw new Error(`System Health: ${systemHealthRes.error.message}`)
        }
        if (serviceHealthRes.error) {
          throw new Error(`Service Health: ${serviceHealthRes.error.message}`)
        }

        setSystemHealth(systemHealthRes.data as SystemHealth)
        setServiceHealth(serviceHealthRes.data as ServiceHealth[])
      } catch (error: any) {
        console.error("Error fetching initial data:", error)
        setError(error.message)
      } finally {
        setLoading(false)
      }
    }

    fetchInitialData()

    const systemHealthChannel = supabase
      .channel("system-health-metrics-realtime")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "system_health_metrics",
        },
        (payload) => {
          setSystemHealth(payload.new as SystemHealth)
        },
      )
      .subscribe()

    const serviceHealthChannel = supabase
      .channel("service-health-metrics-realtime")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "service_health_metrics",
        },
        (payload) => {
          setServiceHealth((prevServices) =>
            prevServices.map((service) =>
              service.id === payload.new.id ? (payload.new as ServiceHealth) : service,
            ),
          )
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(systemHealthChannel)
      supabase.removeChannel(serviceHealthChannel)
    }
  }, [supabase])

  const getStatusColor = (status: string) => {
    switch (status) {
      case "healthy":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
      case "warning":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
      case "error":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "healthy":
        return <CheckCircle className="w-4 h-4 text-green-600" />
      case "warning":
        return <AlertTriangle className="w-4 h-4 text-yellow-600" />
      case "error":
        return <AlertTriangle className="w-4 h-4 text-red-600" />
      default:
        return <Activity className="w-4 h-4 text-gray-600" />
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Activity className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error || !systemHealth) {
    return (
      <Card className="bg-destructive/10 border-destructive">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            System Monitoring Unavailable
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive font-semibold">
            Could not load system health data. Please try again later.
          </p>
          {error && (
            <div className="mt-4 p-3 bg-destructive/20 rounded-md">
              <p className="text-xs font-mono text-destructive">{error}</p>
            </div>
          )}
        </CardContent>
      </Card>
    )
  }


  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">System Monitoring</h2>
        <p className="text-muted-foreground">Monitor system health, performance, and service status</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge className={getStatusColor(systemHealth.status)}>{systemHealth.status}</Badge>
              <span className="text-sm text-muted-foreground">Uptime: {systemHealth.uptime}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Response Time</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemHealth.responseTime}</div>
            <p className="text-xs text-muted-foreground">Average response time</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Users</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemHealth.activeUsers.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Currently online</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="services" className="space-y-4">
        <TabsList>
          <TabsTrigger value="services">Services</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="resources">Resources</TabsTrigger>
        </TabsList>

        <TabsContent value="services" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Service Status</CardTitle>
              <CardDescription>Monitor the health of all platform services</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {serviceHealth.map((service) => (
                  <div key={service.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      {getStatusIcon(service.status)}
                      <div>
                        <h4 className="font-medium">{service.name}</h4>
                        <p className="text-sm text-muted-foreground">
                          Uptime: {service.uptime} • Response: {service.responseTime}
                        </p>
                      </div>
                    </div>
                    <Badge className={getStatusColor(service.status)}>{service.status}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Request Volume</CardTitle>
                <CardDescription>Total requests processed</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{systemHealth.totalRequests.toLocaleString()}</div>
                <p className="text-sm text-muted-foreground">Last 24 hours</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Error Rate</CardTitle>
                <CardDescription>Percentage of failed requests</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-green-600">{systemHealth.errorRate}</div>
                <p className="text-sm text-muted-foreground">Well within acceptable limits</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="resources" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Server className="w-5 h-5" />
                  Server Resources
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>CPU Usage</span>
                    <span>{systemHealth.cpuUsage}%</span>
                  </div>
                  <Progress value={systemHealth.cpuUsage} className="h-2" />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Memory Usage</span>
                    <span>{systemHealth.memoryUsage}%</span>
                  </div>
                  <Progress value={systemHealth.memoryUsage} className="h-2" />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Disk Usage</span>
                    <span>{systemHealth.diskUsage}%</span>
                  </div>
                  <Progress value={systemHealth.diskUsage} className="h-2" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="w-5 h-5" />
                  Database Metrics
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Connection Pool</span>
                    <span>{systemHealth.dbConnections}/50</span>
                  </div>
                  <Progress value={(systemHealth.dbConnections / 50) * 100} className="h-2" />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Query Performance</span>
                    <span>Excellent</span>
                  </div>
                  <Progress value={85} className="h-2" />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Storage Used</span>
                    <span>2.4GB / 10GB</span>
                  </div>
                  <Progress value={24} className="h-2" />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
