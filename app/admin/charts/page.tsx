import { ChartsModule } from "@/components/charts-module"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function ChartsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Data Visualization</h1>
        <p className="text-muted-foreground">
          Interactive charts and graphs for analyzing survey data.
        </p>
      </div>
      <ChartsModule />
    </div>
  )
}