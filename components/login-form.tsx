"use client"

import type React from "react"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

export function LoginForm() {
  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const message = searchParams.get("message")
    if (message) {
      setSuccessMessage(message)
    }
  }, [searchParams])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const supabase = createClient()
    setIsLoading(true)
    setError(null)

    try {
      let email: string;
      // Basic check to see if the identifier is a username or email
      if (!identifier.includes("@")) {
        // It's a username, so we need to get the email from the profiles table using the secure RPC function
        const { data: foundEmail, error: rpcError } = await supabase.rpc(
          "get_email_for_username",
          { p_username: identifier }
        )

        if (rpcError || !foundEmail) {
          throw new Error("User not found")
        }
        email = foundEmail
      } else {
        email = identifier
      }

      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: email,
        password,
      })
      if (signInError) throw signInError
      if (!signInData.user) throw new Error("User not found after sign in.")

      // Fetch user profile to get the role
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", signInData.user.id)
        .single()

      if (profileError) {
        console.log("Profile fetch error:", profileError)
        setError(
          `Your account is not fully set up. DB Error: ${profileError.message}`
        )
        setIsLoading(false)
        return
      }


      const userRole = profile?.role
      const roleRedirects: { [key: string]: string } = {
        admin: "/admin",
        agent: "/agent",
        client: "/client",
      }
      const redirectUrl = userRole && roleRedirects[userRole] ? roleRedirects[userRole] : "/"
      router.push(redirectUrl)
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
      <div className="w-full max-w-md">
        <Card className="shadow-xl border-0 bg-card/95 backdrop-blur">
          <CardHeader className="text-center space-y-2">
            <CardTitle className="text-2xl font-bold text-primary">Survey Platform</CardTitle>
            <CardDescription className="text-muted-foreground">
              Sign in to access your marketing insights dashboard
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="identifier">Username or Email</Label>
                <Input
                  id="identifier"
                  type="text"
                  placeholder="Enter your username or email"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11"
                />
              </div>
              {successMessage && (
                <div className="text-sm text-emerald-600 bg-emerald-50 p-3 rounded-md">{successMessage}</div>
              )}
              {error && <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">{error}</div>}
              <Button type="submit" className="w-full h-11 font-medium" disabled={isLoading}>
                {isLoading ? "Signing in..." : "Sign In"}
              </Button>
            </form>
            <div className="mt-6 text-center text-sm">
              <span className="text-muted-foreground">Don't have an account? </span>
              <Link href="/auth/register" className="text-primary hover:underline font-medium">
                Register here
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
