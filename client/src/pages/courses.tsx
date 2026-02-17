import { useCourses, useEnrollments, useEnroll } from "@/hooks/use-courses";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookOpen, Search, GraduationCap, Clock, BarChart3 } from "lucide-react";
import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Link } from "wouter";

const difficultyColors: Record<string, string> = {
  beginner: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  intermediate: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  advanced: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

export default function CoursesPage() {
  const { data: courses, isLoading: coursesLoading } = useCourses();
  const { data: enrollments } = useEnrollments();
  const enrollMutation = useEnroll();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");

  const enrolledCourseIds = new Set(enrollments?.map(e => e.courseId) ?? []);

  const categories = useMemo(() => {
    if (!courses) return [];
    const cats = new Set(courses.map(c => c.category));
    return Array.from(cats).sort();
  }, [courses]);

  const filteredCourses = useMemo(() => {
    if (!courses) return [];
    return courses.filter(c => {
      const matchesSearch = !search ||
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.description?.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = categoryFilter === "all" || c.category === categoryFilter;
      const matchesDifficulty = difficultyFilter === "all" || c.difficulty === difficultyFilter;
      return matchesSearch && matchesCategory && matchesDifficulty;
    });
  }, [courses, search, categoryFilter, difficultyFilter]);

  return (
    <div className="space-y-6" data-testid="courses-page">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="text-2xl font-bold font-display" data-testid="text-courses-title">Course Catalog</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Browse available courses and enroll to start learning.
        </p>
      </motion.div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
            data-testid="input-search-courses"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-[160px]" data-testid="select-category">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map(cat => (
              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={difficultyFilter} onValueChange={setDifficultyFilter}>
          <SelectTrigger className="w-full sm:w-[160px]" data-testid="select-difficulty">
            <SelectValue placeholder="Difficulty" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Levels</SelectItem>
            <SelectItem value="beginner">Beginner</SelectItem>
            <SelectItem value="intermediate">Intermediate</SelectItem>
            <SelectItem value="advanced">Advanced</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {coursesLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-3 w-full mt-2" />
                <Skeleton className="h-3 w-2/3 mt-1" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-9 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-semibold" data-testid="text-no-courses">No courses found</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {courses?.length === 0
                ? "No courses have been published yet. Check back soon."
                : "Try adjusting your search or filters."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course, index) => {
            const isEnrolled = enrolledCourseIds.has(course.id);
            return (
              <motion.div
                key={course.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: index * 0.05 }}
              >
                <Card className="h-full flex flex-col hover-elevate" data-testid={`card-course-${course.id}`}>
                  <CardHeader className="flex-1">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] shrink-0">{course.category}</Badge>
                      <Badge
                        variant="secondary"
                        className={`text-[10px] ${difficultyColors[course.difficulty] || ""}`}
                      >
                        {course.difficulty}
                      </Badge>
                    </div>
                    <Link href={`/courses/${course.id}`}>
                      <CardTitle className="text-base mt-2 cursor-pointer hover:underline" data-testid={`text-course-title-${course.id}`}>
                        {course.title}
                      </CardTitle>
                    </Link>
                    {course.description && (
                      <CardDescription className="line-clamp-2 text-xs mt-1">
                        {course.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="pt-0">
                    {isEnrolled ? (
                      <Link href={`/courses/${course.id}`}>
                        <Button variant="secondary" size="sm" data-testid={`button-enrolled-${course.id}`}>
                          <GraduationCap className="mr-1.5 h-3.5 w-3.5" /> Continue
                        </Button>
                      </Link>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => enrollMutation.mutate(course.id)}
                        disabled={enrollMutation.isPending}
                        data-testid={`button-enroll-${course.id}`}
                      >
                        <BookOpen className="mr-1.5 h-3.5 w-3.5" /> Enroll
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
