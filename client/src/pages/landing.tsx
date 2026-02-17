import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck, Users, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-gray-50">
    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
  </div>;

  return (
    <div className="flex flex-col items-center justify-center py-12 md:py-24 text-center space-y-8">
      
      {/* Hero Section */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="max-w-3xl space-y-6"
      >
        <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent bg-primary/10 text-primary hover:bg-primary/20">
          v2.0 Now Available
        </div>
        <h1 className="text-4xl md:text-6xl font-display font-bold text-gray-900 tracking-tight leading-tight">
          Manage your organization with <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-600">confidence</span>.
        </h1>
        <p className="text-xl text-gray-500 max-w-2xl mx-auto">
          Secure, scalable, and intuitive user management for modern teams. 
          Everything you need to handle authentication and roles.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
          {user ? (
            <Link href="/profile">
              <Button size="lg" className="rounded-full text-lg px-8 py-6 shadow-xl shadow-primary/20 hover:shadow-2xl hover:shadow-primary/30 transition-all">
                Go to Dashboard <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
          ) : (
            <Button 
              size="lg" 
              className="rounded-full text-lg px-8 py-6 bg-gray-900 hover:bg-black text-white shadow-xl hover:scale-105 transition-all duration-300"
              onClick={() => window.location.href = "/api/login"}
            >
              Get Started for Free
            </Button>
          )}
        </div>
      </motion.div>

      {/* Feature Grid */}
      <motion.div 
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-6xl mt-20"
      >
        {[
          {
            icon: ShieldCheck,
            title: "Enterprise Security",
            description: "Bank-grade encryption and secure authentication powered by Replit Auth."
          },
          {
            icon: Users,
            title: "Role Management",
            description: "Granular access control with admin and user roles to keep data safe."
          },
          {
            icon: Zap,
            title: "Lightning Fast",
            description: "Built on a modern stack for instant page loads and real-time updates."
          }
        ].map((feature, i) => (
          <div key={i} className="bg-white p-8 rounded-2xl border border-gray-100 shadow-lg shadow-gray-200/50 hover:shadow-xl transition-shadow duration-300">
            <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center mb-6">
              <feature.icon className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-3">{feature.title}</h3>
            <p className="text-gray-500 leading-relaxed">
              {feature.description}
            </p>
          </div>
        ))}
      </motion.div>

      {/* Visual Element / Placeholder for Dashboard Preview */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, delay: 0.4 }}
        className="w-full max-w-5xl mt-12 rounded-2xl overflow-hidden shadow-2xl border border-gray-200 bg-gray-900/5 p-2"
      >
        <div className="bg-white rounded-xl overflow-hidden aspect-[16/9] relative flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100">
           {/* Abstract UI representation */}
           <div className="absolute inset-0 grid grid-cols-12 gap-4 p-8 opacity-50">
             <div className="col-span-3 bg-gray-200 rounded-lg h-full animate-pulse"></div>
             <div className="col-span-9 space-y-4">
                <div className="h-24 bg-white rounded-lg shadow-sm w-full"></div>
                <div className="h-64 bg-white rounded-lg shadow-sm w-full grid grid-cols-3 gap-4 p-4">
                   <div className="bg-gray-100 rounded h-full"></div>
                   <div className="bg-gray-100 rounded h-full"></div>
                   <div className="bg-gray-100 rounded h-full"></div>
                </div>
             </div>
           </div>
           <div className="z-10 text-gray-400 font-display font-bold text-2xl">
             Powerful Dashboard Interface
           </div>
        </div>
      </motion.div>
    </div>
  );
}
