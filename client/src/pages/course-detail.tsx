import { useState } from "react";
import { useRoute } from "wouter";
import { useCourses, useLessons, useProgress, useCompleteLesson, useEnrollments, useEnroll } from "@/hooks/use-courses";
import { useConfetti } from "@/hooks/use-confetti";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Circle, BookOpen, Video, Code, HelpCircle, ArrowLeft, Play, ChevronDown, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const TYPE_ICONS: Record<string, typeof BookOpen> = {
  text: BookOpen,
  video: Video,
  coding: Code,
  quiz: HelpCircle,
};

const TYPE_LABELS: Record<string, string> = {
  text: "Reading",
  video: "Video",
  coding: "Lab",
  quiz: "Quiz",
};

export default function CourseDetailPage() {
  const [, params] = useRoute("/courses/:courseId");
  const courseId = params?.courseId ?? "";
  const { data: courses, isLoading: coursesLoading } = useCourses();
  const { data: lessons, isLoading: lessonsLoading } = useLessons(courseId);
  const { data: progressData } = useProgress(courseId);
  const { data: enrollments } = useEnrollments();
  const completeLesson = useCompleteLesson();
  const enrollMutation = useEnroll();
  const { fireConfetti } = useConfetti();
  const queryClient = useQueryClient();
  const [expandedLessonId, setExpandedLessonId] = useState<string | null>(null);

  const course = courses?.find(c => c.id === courseId);
  const enrollment = enrollments?.find(e => e.courseId === courseId);
  const isEnrolled = !!enrollment;

  const handleComplete = (lessonId: string) => {
    completeLesson.mutate(lessonId, {
      onSuccess: () => {
        fireConfetti();
        queryClient.invalidateQueries({ queryKey: ["/api/progress", courseId] });
      },
    });
  };

  const toggleLesson = (lessonId: string) => {
    setExpandedLessonId(prev => (prev === lessonId ? null : lessonId));
  };

  if (coursesLoading || lessonsLoading) {
    return (
      <div className="space-y-4 max-w-3xl mx-auto" data-testid="loading-course-detail">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="text-center py-12" data-testid="course-not-found">
        <p className="text-muted-foreground">Course not found.</p>
        <Link href="/courses">
          <Button variant="outline" className="mt-4" data-testid="button-back-courses">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Courses
          </Button>
        </Link>
      </div>
    );
  }

  const completedIds = new Set((progressData ?? []).filter(p => p.isCompleted).map(p => p.lessonId));
  const sortedLessons = [...(lessons ?? [])].sort((a, b) => a.position - b.position);
  const totalLessons = sortedLessons.length;
  const completedCount = sortedLessons.filter(l => completedIds.has(l.id)).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link href="/courses">
        <Button variant="ghost" size="sm" data-testid="button-back-courses">
          <ArrowLeft className="mr-2 h-4 w-4" /> Courses
        </Button>
      </Link>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold" data-testid="text-course-title">{course.title}</h1>
        {course.description && (
          <p className="text-muted-foreground" data-testid="text-course-description">{course.description}</p>
        )}
        <div className="flex items-center gap-2 flex-wrap">
          {course.category && <Badge variant="secondary" data-testid="badge-category">{course.category}</Badge>}
          {course.difficulty && <Badge variant="outline" data-testid="badge-difficulty">{course.difficulty}</Badge>}
        </div>
      </div>

      {!isEnrolled ? (
        <Card data-testid="card-enroll-cta">
          <CardContent className="flex items-center justify-between gap-4 py-6">
            <div>
              <p className="font-medium">Ready to start learning?</p>
              <p className="text-sm text-muted-foreground">Enroll to track your progress and complete lessons.</p>
            </div>
            <Button
              onClick={() => enrollMutation.mutate(courseId)}
              disabled={enrollMutation.isPending}
              data-testid="button-enroll"
            >
              <Play className="mr-2 h-4 w-4" />
              {enrollMutation.isPending ? "Enrolling..." : "Enroll Now"}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card data-testid="card-progress-summary">
          <CardContent className="py-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <p className="text-sm text-muted-foreground">Progress</p>
                <p className="text-lg font-semibold" data-testid="text-progress-count">
                  {completedCount} / {totalLessons} lessons completed
                </p>
              </div>
              <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all"
                  style={{ width: `${totalLessons > 0 ? (completedCount / totalLessons) * 100 : 0}%` }}
                  data-testid="progress-bar"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Lessons</h2>
        {sortedLessons.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-testid="text-no-lessons">
            No lessons available yet.
          </p>
        ) : (
          <div className="space-y-2">
            {sortedLessons.map((lesson, idx) => {
              const done = completedIds.has(lesson.id);
              const Icon = TYPE_ICONS[lesson.type] ?? BookOpen;
              const isExpanded = expandedLessonId === lesson.id;
              const hasContent = !!lesson.content && lesson.content.length > 0;

              return (
                <motion.div
                  key={lesson.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                >
                  <Card
                    className={`transition-colors ${done ? "border-primary/30 bg-primary/5" : ""}`}
                    data-testid={`card-lesson-${lesson.id}`}
                  >
                    <div
                      className="flex items-center justify-between gap-3 py-3 px-4 cursor-pointer select-none"
                      onClick={() => hasContent && toggleLesson(lesson.id)}
                      data-testid={`button-expand-${lesson.id}`}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          hasContent && toggleLesson(lesson.id);
                        }
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`flex-shrink-0 ${done ? "text-primary" : "text-muted-foreground"}`}>
                          {done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                        </div>
                        <Icon className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                        <span className={`truncate font-medium ${done ? "line-through text-muted-foreground" : ""}`} data-testid={`text-lesson-title-${lesson.id}`}>
                          {lesson.title}
                        </span>
                        <Badge variant="outline" className="flex-shrink-0">
                          {TYPE_LABELS[lesson.type] ?? lesson.type}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {isEnrolled && !done && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleComplete(lesson.id);
                            }}
                            disabled={completeLesson.isPending}
                            data-testid={`button-complete-${lesson.id}`}
                          >
                            Mark Complete
                          </Button>
                        )}
                        {hasContent && (
                          <div className="text-muted-foreground">
                            {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </div>
                        )}
                      </div>
                    </div>

                    <AnimatePresence>
                      {isExpanded && hasContent && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25, ease: "easeInOut" }}
                          className="overflow-hidden"
                        >
                          <div className="border-t px-4 py-4" data-testid={`content-lesson-${lesson.id}`}>
                            <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:font-semibold prose-headings:tracking-tight prose-h1:text-xl prose-h2:text-lg prose-h3:text-base prose-pre:bg-muted prose-pre:border prose-pre:rounded-md prose-code:text-sm prose-code:before:content-none prose-code:after:content-none prose-table:text-sm prose-th:text-left prose-td:py-1 prose-th:py-1">
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {lesson.content!}
                              </ReactMarkdown>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
