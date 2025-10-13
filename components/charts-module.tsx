"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Bar, Pie, Doughnut, Line } from "react-chartjs-2"
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
} from "chart.js"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
)

interface Survey {
  id: string
  title: string
}

interface AggregatedData {
  responseCount: number
  responsesByDate: { date: string; count: number }[]
  questionBreakdown: {
    question: string
    type: string
    answers: { answer: string; count: number }[]
  }[]
}

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: "top" as const,
    },
    title: {
      display: true,
      font: {
        size: 16,
      },
    },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: {
        precision: 0,
      },
    },
  },
}

export function ChartsModule() {
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [selectedSurvey, setSelectedSurvey] = useState<string>("")
  const [aggregatedData, setAggregatedData] = useState<AggregatedData | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const fetchSurveys = async () => {
      const supabase = createClient()
      const { data, error } = await supabase.from("surveys").select("id, title")
      if (error) {
        console.error("Error fetching surveys:", error)
        return
      }
      setSurveys(data)
      if (data.length > 0) {
        setSelectedSurvey(data[0].id)
      }
    }
    fetchSurveys()
  }, [])

  useEffect(() => {
    if (selectedSurvey) {
      fetchChartData(selectedSurvey)
    }
  }, [selectedSurvey])

  const fetchChartData = async (surveyId: string) => {
    setLoading(true)
    setAggregatedData(null)
    const supabase = createClient()

    // This would ideally be a call to a Supabase Edge Function (e.g., `get-survey-analytics`)
    // that performs the aggregation on the server-side for performance.
    // For simplicity, we are doing the aggregation on the client-side here.
    const { data: responses, error } = await supabase
      .from("survey_responses")
      .select("started_at, question_responses ( answer_text, answer_data, questions (question_text, question_type) )")
      .eq("survey_id", surveyId)

    if (error) {
      console.error("Error fetching survey responses:", error)
      setLoading(false)
      return
    }

    // --- Data Aggregation Logic ---
    const responseCount = responses.length
    const responsesByDate = responses
      .map((r) => new Date(r.started_at).toISOString().split("T")[0])
      .reduce((acc, date) => {
        acc[date] = (acc[date] || 0) + 1
        return acc
      }, {} as Record<string, number>)

    const questionMap: Record<string, { type: string; answers: Record<string, number> }> = {}
    responses.forEach((response) => {
      response.question_responses.forEach((qr) => {
        if (!qr.questions) return
        const questionText = qr.questions.question_text
        if (!questionMap[questionText]) {
          questionMap[questionText] = { type: qr.questions.question_type, answers: {} }
        }

        const answer = qr.answer_text || JSON.stringify(qr.answer_data) || "Not Answered"
        questionMap[questionText].answers[answer] = (questionMap[questionText].answers[answer] || 0) + 1
      })
    })

    const questionBreakdown = Object.entries(questionMap).map(([question, data]) => ({
      question,
      type: data.type,
      answers: Object.entries(data.answers).map(([answer, count]) => ({ answer, count })),
    }))
    // --- End of Aggregation ---

    setAggregatedData({
      responseCount,
      responsesByDate: Object.entries(responsesByDate)
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
      questionBreakdown,
    })
    setLoading(false)
  }

  const generateRandomColor = (seed: string) => {
    let hash = 0
    for (let i = 0; i < seed.length; i++) {
      hash = seed.charCodeAt(i) + ((hash << 5) - hash)
    }
    const c = (hash & 0x00ffffff).toString(16).toUpperCase()
    return "#" + "00000".substring(0, 6 - c.length) + c
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Survey Analytics</CardTitle>
            <CardDescription>Visualizing survey response data</CardDescription>
          </div>
          <div className="w-full max-w-xs">
            <Select value={selectedSurvey} onValueChange={setSelectedSurvey}>
              <SelectTrigger>
                <SelectValue placeholder="Select a survey" />
              </SelectTrigger>
              <SelectContent>
                {surveys.map((survey) => (
                  <SelectItem key={survey.id} value={survey.id}>
                    {survey.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      {loading && <div className="text-center py-8">Loading chart data...</div>}
      {!loading && !aggregatedData && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No data available for the selected survey.
          </CardContent>
        </Card>
      )}

      {aggregatedData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Total Responses</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold">{aggregatedData.responseCount}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Responses Over Time</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              <Line
                options={{ ...chartOptions, plugins: { ...chartOptions.plugins, title: { display: false } } }}
                data={{
                  labels: aggregatedData.responsesByDate.map((item) => item.date),
                  datasets: [
                    {
                      label: "Responses",
                      data: aggregatedData.responsesByDate.map((item) => item.count),
                      borderColor: "rgb(75, 192, 192)",
                      backgroundColor: "rgba(75, 192, 192, 0.5)",
                      fill: true,
                    },
                  ],
                }}
              />
            </CardContent>
          </Card>

          {aggregatedData.questionBreakdown.map((qb, index) => (
            <Card key={index}>
              <CardHeader>
                <CardTitle>{qb.question}</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {["single_choice", "multiple_choice", "yes_no"].includes(qb.type) ? (
                  <Doughnut
                    options={{ ...chartOptions, plugins: { ...chartOptions.plugins, title: { display: false } } }}
                    data={{
                      labels: qb.answers.map((a) => a.answer),
                      datasets: [
                        {
                          label: "Responses",
                          data: qb.answers.map((a) => a.count),
                          backgroundColor: qb.answers.map((a) => generateRandomColor(a.answer)),
                        },
                      ],
                    }}
                  />
                ) : (
                  <Bar
                    options={{ ...chartOptions, plugins: { ...chartOptions.plugins, title: { display: false } } }}
                    data={{
                      labels: qb.answers.map((a) => a.answer),
                      datasets: [
                        {
                          label: "Count",
                          data: qb.answers.map((a) => a.count),
                          backgroundColor: "rgba(53, 162, 235, 0.5)",
                        },
                      ],
                    }}
                  />
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}