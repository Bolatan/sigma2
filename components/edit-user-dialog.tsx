"use client"

import { useState, useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { updateUser } from "@/app/admin/users/actions"
import { getCompanies } from "@/app/admin/companies/actions"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import { User } from "@supabase/supabase-js"

const UpdateUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters long").optional().or(z.literal('')),
  fullName: z.string().min(1, "Full name is required"),
  username: z.string().min(1, "Username is required"),
  role: z.enum(["admin", "agent", "client"]),
  companyId: z.string().optional(),
})

type UpdateUserFormData = z.infer<typeof UpdateUserSchema>
type Company = {
  id: string
  name: string
}

interface EditUserDialogProps {
  isOpen: boolean
  onClose: () => void
  user: User | null
}

export function EditUserDialog({ isOpen, onClose, user }: EditUserDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [companies, setCompanies] = useState<Company[]>([])
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    control,
    watch,
  } = useForm<UpdateUserFormData>({
    resolver: zodResolver(UpdateUserSchema),
  })

  const role = watch("role")

  useEffect(() => {
    async function fetchCompanies() {
      const companyData = await getCompanies()
      setCompanies(companyData)
    }
    fetchCompanies()
  }, [])

  useEffect(() => {
    if (user) {
      const supabase = createClient()
      const fetchUserProfile = async () => {
        const { data: profile } = await supabase
          .from("profiles")
          .select("company_id, username")
          .eq("id", user.id)
          .single()

        reset({
          email: user.email,
          fullName: user.user_metadata?.full_name,
          username: profile?.username || '',
          role: user.user_metadata?.role,
          password: "",
          companyId: profile?.company_id || "",
        })
      }
      fetchUserProfile()
    }
  }, [user, reset])

  const onSubmit = async (data: UpdateUserFormData) => {
    if (!user) return

    setIsSubmitting(true)
    const formData = new FormData()
    formData.append("userId", user.id)
    formData.append("email", data.email)
    if (data.password) {
      formData.append("password", data.password)
    }
    formData.append("fullName", data.fullName)
    formData.append("username", data.username)
    formData.append("role", data.role)
    if (data.companyId) {
      formData.append("companyId", data.companyId)
    }

    const result = await updateUser(formData)

    if (result.error) {
      const errorMessage = typeof result.error === 'object' ? JSON.stringify(result.error) : result.error;
      toast.error(errorMessage)
    } else {
      toast.success("User updated successfully!")
      onClose()
    }
    setIsSubmitting(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
          <DialogDescription>
            Update the details for this user.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name</Label>
            <Input id="fullName" {...register("fullName")} />
            {errors.fullName && (
              <p className="text-red-500 text-sm">{errors.fullName.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input id="username" {...register("username")} />
            {errors.username && (
              <p className="text-red-500 text-sm">{errors.username.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register("email")} />
            {errors.email && (
              <p className="text-red-500 text-sm">{errors.email.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              {...register("password")}
              placeholder="Leave blank to keep current password"
            />
            {errors.password && (
              <p className="text-red-500 text-sm">{errors.password.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <Controller
              name="role"
              control={control}
              render={({ field }) => (
                <Select
                  onValueChange={field.onChange}
                  value={field.value || ""}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="agent">Agent</SelectItem>
                    <SelectItem value="client">Client</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            {errors.role && (
              <p className="text-red-500 text-sm">{errors.role.message}</p>
            )}
          </div>
          {role === "client" && (
            <div className="space-y-2">
              <Label htmlFor="companyId">Company</Label>
              <Controller
                name="companyId"
                control={control}
                render={({ field }) => (
                  <Select
                    onValueChange={field.onChange}
                    value={field.value || ""}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a company" />
                    </SelectTrigger>
                    <SelectContent>
                      {companies.map((company) => (
                        <SelectItem key={company.id} value={company.id}>
                          {company.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.companyId && (
                <p className="text-red-500 text-sm">
                  {errors.companyId.message}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Updating..." : "Update User"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}