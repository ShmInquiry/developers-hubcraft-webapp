import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@shared/models/auth";

// Re-export User type for convenience
export type { User };

// Type definition for update input since it wasn't exported from routes directly in the snippet
type UpdateUserInput = {
  firstName?: string;
  lastName?: string;
  role?: 'user' | 'admin';
};

export function useUsers() {
  return useQuery({
    queryKey: [api.users.list.path],
    queryFn: async () => {
      const res = await fetch(api.users.list.path, { credentials: "include" });
      if (!res.ok) {
        if (res.status === 403) throw new Error("Unauthorized: Admin access required");
        throw new Error("Failed to fetch users");
      }
      return await res.json() as User[];
    },
  });
}

export function useUser(id: string) {
  return useQuery({
    queryKey: [api.users.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.users.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch user");
      return await res.json() as User;
    },
    enabled: !!id,
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string } & UpdateUserInput) => {
      const url = buildUrl(api.users.update.path, { id });
      const res = await fetch(url, {
        method: api.users.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to update user");
      }

      return await res.json() as User;
    },
    onSuccess: (updatedUser) => {
      // Invalidate list to show new info
      queryClient.invalidateQueries({ queryKey: [api.users.list.path] });
      // Invalidate specific user
      queryClient.invalidateQueries({ queryKey: [api.users.get.path, updatedUser.id] });
      // Invalidate "me" if I updated myself
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });

      toast({
        title: "Success",
        description: "User profile updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
