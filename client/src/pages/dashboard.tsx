import { useAuth } from "@/hooks/use-auth";
import { useCourses, useEnrollments, useRecommendations, type Recommendation } from "@/hooks/use-courses";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import {
  BookOpen, GraduationCap, TrendingUp, Clock,
  ArrowRight, Shield, Brain, Code, Layout,
} from "lucide-react";
import { motion } from "framer-motion";

const ICON_MAP: Record<string, React.ElementType> = {
  Shield, Brain, Code, Layout, BookOpen,
};

function StatCard({ icon: Icon, label, value, description }: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  description?: string;
}) {
  return (
    <Card data-testid={`stat-card-${label.toLowerCase().replace(/\s/g, "-")}`}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center">
          <Icon className="h-4 w-4 text-primary" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold font-display">{value}</div>
        {description && <p className="text-xs text-muted-foreground mt-1">{description}</p>}
      </CardContent>
    </Card>
  );
}

function RecommendationCard({ rec, index }: { rec: Recommendation; index: number }) {
  const IconComp = ICON_MAP[rec.icon ?? ""] ?? BookOpen;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay: index * 0.08 }}
    >
      <Card className="hover-elevate" data-testid={`recommendation-card-${rec.courseId}`}>
        <CardContent className="p-4 flex items-start gap-3">
          <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
            <IconComp className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-semibold text-sm truncate" data-testid={`text-rec-title-${rec.courseId}`}>{rec.title}</h4>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{rec.reason}</p>
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              <Badge variant="secondary" className="text-[10px]">
                {Math.round(rec.score * 100)}% match
              </Badge>
              {rec.difficulty && (
                <Badge variant="outline" className="text-[10px]">
                  {rec.difficulty}
                </Badge>
              )}
              {rec.estimatedHours && (
                <Badge variant="outline" className="text-[10px]">
                  <Clock className="h-2.5 w-2.5 mr-0.5" /> {rec.estimatedHours}h
                </Badge>
              )}
            </div>
            {rec.tags && rec.tags.length > 0 && (
              <div className="flex gap-1 mt-1.5 flex-wrap">
                {rec.tags.slice(0, 3).map(tag => (
                  <span key={tag} className="text-[10px] text-muted-foreground">#{tag}</span>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function EnrollmentCard({ enrollment, course, index }: {
  enrollment: { courseId: string; status: string; progressPercent: number | null };
  course?: { title: string; category: string; difficulty: string } | null;
  index: number;
}) {
  const progressValue = (enrollment.progressPercent ?? 0) * 100;
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay: index * 0.08 }}
    >
      <Link href={`/courses/${enrollment.courseId}`} className="no-underline block">
      <Card className="hover-elevate cursor-pointer" data-testid={`enrollment-card-${enrollment.courseId}`}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h4 className="font-semibold text-sm truncate" data-testid={`text-enrollment-title-${enrollment.courseId}`}>
                {course?.title ?? "Course"}
              </h4>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {course?.category && <Badge variant="outline" className="text-[10px]">{course.category}</Badge>}
                {course?.difficulty && (
                  <Badge variant="secondary" className="text-[10px]">{course.difficulty}</Badge>
                )}
              </div>
            </div>
            <Badge
              variant={enrollment.status === "completed" ? "default" : "secondary"}
              className="text-[10px] shrink-0"
            >
              {enrollment.status}
            </Badge>
          </div>
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span>Progress</span>
              <span>{Math.round(progressValue)}%</span>
            </div>
            <Progress value={progressValue} className="h-1.5" />
          </div>
        </CardContent>
      </Card>
      </Link>
    </motion.div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: courses, isLoading: coursesLoading } = useCourses();
  const { data: enrollments, isLoading: enrollmentsLoading } = useEnrollments();
  const { data: recommendations, isLoading: recsLoading } = useRecommendations();

  const activeEnrollments = enrollments?.filter(e => e.status === "active") ?? [];
  const completedEnrollments = enrollments?.filter(e => e.status === "completed") ?? [];

  const courseLookup = new Map<string, typeof courses extends (infer T)[] | undefined ? T : never>();
  courses?.forEach(c => courseLookup.set(c.id, c));

  return (
    <div className="space-y-6 relative" data-testid="dashboard-page">
      <div className="absolute inset-0 bg-grid-pattern pointer-events-none opacity-50 -z-10" />

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold font-display" data-testid="text-greeting">
              Welcome back{user?.firstName ? `, ${user.firstName}` : ""}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Here's an overview of your learning progress.
            </p>
          </div>
          <Link href="/courses">
            <Button variant="outline" data-testid="button-browse-courses">
              Browse Courses <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {coursesLoading || enrollmentsLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0 }}>
              <StatCard icon={BookOpen} label="Enrolled" value={enrollments?.length ?? 0} description="Total courses" />
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
              <StatCard icon={TrendingUp} label="In Progress" value={activeEnrollments.length} description="Active courses" />
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <StatCard icon={GraduationCap} label="Completed" value={completedEnrollments.length} description="Finished courses" />
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
              <StatCard icon={Clock} label="Available" value={courses?.length ?? 0} description="In catalog" />
            </motion.div>
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold font-display" data-testid="text-active-courses">Active Courses</h2>
            {activeEnrollments.length > 0 && (
              <Link href="/courses">
                <Button variant="ghost" size="sm" data-testid="link-view-all-courses">View all</Button>
              </Link>
            )}
          </div>
          {enrollmentsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i}><CardContent className="p-4"><Skeleton className="h-16 w-full" /></CardContent></Card>
              ))}
            </div>
          ) : activeEnrollments.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center">
                <BookOpen className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground" data-testid="text-no-enrollments">
                  You haven't enrolled in any courses yet.
                </p>
                <Link href="/courses">
                  <Button variant="outline" size="sm" className="mt-3" data-testid="button-find-courses">
                    Find courses
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {activeEnrollments.slice(0, 5).map((enrollment, i) => (
                <EnrollmentCard
                  key={enrollment.id}
                  enrollment={enrollment}
                  course={courseLookup.get(enrollment.courseId)}
                  index={i}
                />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold font-display" data-testid="text-recommendations">Recommendations</h2>
          {recsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i}><CardContent className="p-4"><Skeleton className="h-14 w-full" /></CardContent></Card>
              ))}
            </div>
          ) : !recommendations || recommendations.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center">
                <BookOpen className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground" data-testid="text-no-recommendations">
                  No recommendations available yet. Enroll in a course to get started.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {recommendations.slice(0, 5).map((rec, i) => (
                <RecommendationCard key={rec.courseId} rec={rec} index={i} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
