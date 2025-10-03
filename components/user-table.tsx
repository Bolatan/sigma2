"use client"

import { useEffect, useState } from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { getUsers } from "@/app/admin/users/actions"
import { User } from "@supabase/supabase-js"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"

interface UserTableProps {
  onEditUser: (user: User) => void
  onDeleteUser: (user: User) => void
}

export function UserTable({ onEditUser, onDeleteUser }: UserTableProps) {
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const result = await getUsers()
        if (result.error) {
          toast.error(result.error)
        } else if (result.data) {
          setUsers(result.data)
        }
      } catch (error) {
        toast.error("An unexpected error occurred while fetching users.")
      } finally {
        setIsLoading(false)
      }
    }

    fetchUsers()
  }, [])

  if (isLoading) {
    return <p>Loading users...</p>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Full Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map(user => (
          <TableRow key={user.id}>
            <TableCell>{user.user_metadata?.full_name || "N/A"}</TableCell>
            <TableCell>{user.email}</TableCell>
            <TableCell>
              <Badge>{user.user_metadata?.role || "N/A"}</Badge>
            </TableCell>
            <TableCell>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEditUser(user)}
                className="mr-2"
              >
                Edit
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => onDeleteUser(user)}
              >
                Delete
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}