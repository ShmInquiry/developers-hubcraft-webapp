import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { 
  LogOut, 
  User as UserIcon, 
  Shield, 
  Menu, 
  X,
  LayoutDashboard
} from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Helper to check active route
  const isActive = (path: string) => location === path;

  // Navigation Items
  const navItems = [
    { label: "Profile", path: "/profile", icon: UserIcon },
    // Only show Admin link if user has admin role (assuming user object has role property)
    // Note: The schema in prompt didn't explicitly show 'role' in User type but the routes imply it exists.
    // We'll cast to any to avoid TS errors if the generated type is strict, 
    // but in a real app we'd extend the User type.
    ...((user as any)?.role === 'admin' ? [{ label: "Admin", path: "/admin", icon: Shield }] : []),
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-body">
      {/* Navbar */}
      <nav className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex">
              <Link href="/" className="flex-shrink-0 flex items-center gap-2 cursor-pointer">
                <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white">
                  <LayoutDashboard size={20} />
                </div>
                <span className="font-display font-bold text-xl tracking-tight text-gray-900">
                  Nexus<span className="text-primary">Admin</span>
                </span>
              </Link>
              
              {/* Desktop Nav */}
              <div className="hidden sm:ml-10 sm:flex sm:space-x-8">
                {user && navItems.map((item) => (
                  <Link key={item.path} href={item.path}>
                    <div className={`
                      inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium h-full transition-colors cursor-pointer
                      ${isActive(item.path) 
                        ? "border-primary text-gray-900" 
                        : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"}
                    `}>
                      <item.icon className="w-4 h-4 mr-2" />
                      {item.label}
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="hidden sm:ml-6 sm:flex sm:items-center space-x-4">
              {user ? (
                <div className="flex items-center gap-4">
                  <div className="text-sm text-right">
                    <p className="font-medium text-gray-900 leading-none">{user.firstName} {user.lastName}</p>
                    <p className="text-xs text-gray-500 mt-1">{(user as any).role || 'User'}</p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => logout()}
                    className="text-gray-500 hover:text-destructive hover:bg-destructive/10"
                    title="Log out"
                  >
                    <LogOut className="w-5 h-5" />
                  </Button>
                </div>
              ) : (
                <Button 
                  onClick={() => window.location.href = "/api/login"}
                  className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/25"
                >
                  Log In
                </Button>
              )}
            </div>

            {/* Mobile menu button */}
            <div className="-mr-2 flex items-center sm:hidden">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary"
              >
                {isMobileMenuOpen ? (
                  <X className="block h-6 w-6" />
                ) : (
                  <Menu className="block h-6 w-6" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="sm:hidden bg-white border-b border-gray-200 overflow-hidden"
            >
              <div className="pt-2 pb-3 space-y-1">
                {user && navItems.map((item) => (
                  <Link key={item.path} href={item.path}>
                    <div className={`
                      block pl-3 pr-4 py-2 border-l-4 text-base font-medium cursor-pointer
                      ${isActive(item.path)
                        ? "bg-indigo-50 border-primary text-primary"
                        : "border-transparent text-gray-500 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700"}
                    `}>
                      <div className="flex items-center">
                        <item.icon className="w-5 h-5 mr-3" />
                        {item.label}
                      </div>
                    </div>
                  </Link>
                ))}
                {!user && (
                   <div 
                    onClick={() => window.location.href = "/api/login"}
                    className="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-500 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700 cursor-pointer"
                  >
                    Log In
                  </div>
                )}
                {user && (
                  <div 
                    onClick={() => logout()}
                    className="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-destructive hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <div className="flex items-center">
                      <LogOut className="w-5 h-5 mr-3" />
                      Log Out
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
