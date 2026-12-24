import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
import { defaultRouteForUser } from '@/lib/workspaces';
import { Spinner } from '@/components/ui/Feedback';
import { HomePage } from '@/pages/HomePage';

/** Shows the public home page, or sends a signed-in person to their dashboard. */
export function HomeRedirect() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const status = useAuthStore((s) => s.status);

  if (!token) return <HomePage />;

  if (status !== 'ready') {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return <Navigate to={defaultRouteForUser(user)} replace />;
}
