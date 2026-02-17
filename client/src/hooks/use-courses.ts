import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest, getQueryFn } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Course, Enrollment } from "@shared/schema";

export function useCourses() {
  return useQuery<Course[]>({
    queryKey: ["/api/courses"],
  });
}

export function useCourse(id: string) {
  return useQuery<Course>({
    queryKey: ["/api/courses", id],
    enabled: !!id,
  });
}

export function useEnrollments() {
  return useQuery<Enrollment[]>({
    queryKey: ["/api/enrollments"],
  });
}

export function useEnroll() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (courseId: string) => {
      const res = await apiRequest("POST", "/api/enrollments", { courseId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/courses"] });
      toast({ title: "Enrolled", description: "You have been enrolled in the course." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

export function useLessons(courseId: string) {
  return useQuery<Array<{ id: string; title: string; type: string; position: number; content: string | null }>>({
    queryKey: ["/api/courses", courseId, "lessons"],
    queryFn: async () => {
      const res = await fetch(`/api/courses/${courseId}/lessons`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch lessons");
      return res.json();
    },
    enabled: !!courseId,
  });
}

export function useProgress(courseId: string) {
  return useQuery<Array<{ lessonId: string; isCompleted: boolean }>>({
    queryKey: ["/api/progress", courseId],
    queryFn: async () => {
      const res = await fetch(`/api/courses/${courseId}/progress`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!courseId,
  });
}

export function useCompleteLesson() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (lessonId: string) => {
      const res = await apiRequest("POST", `/api/lessons/${lessonId}/complete`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/enrollments"] });
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey;
        return Array.isArray(key) && key[0] === "/api/progress";
      }});
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey;
        return Array.isArray(key) && key[0] === "/api/courses";
      }});
      toast({ title: "Lesson Completed", description: "Great progress! Keep going." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

export type Recommendation = {
  courseId: string;
  title: string;
  reason: string;
  score: number;
  icon?: string;
  difficulty?: string;
  category?: string;
  estimatedHours?: number | null;
  tags?: string[];
};

export function useRecommendations() {
  return useQuery<Recommendation[]>({
    queryKey: ["/api/recommendations"],
    queryFn: async () => {
      const res = await fetch("/api/recommendations", { credentials: "include" });
      if (res.status === 503) return [];
      if (!res.ok) throw new Error("Failed to fetch recommendations");
      return res.json();
    },
    retry: false,
  });
}
