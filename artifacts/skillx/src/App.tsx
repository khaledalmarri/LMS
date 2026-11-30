import { type ReactNode, lazy, Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import NotFound from '@/pages/not-found';
import Home from '@/pages/home';
import { AssistantLauncher } from '@/components/assistant/launcher';
import { AuthProvider } from '@/components/app/auth';
import { AppGuard } from '@/components/app/guard';
const Admin = lazy(() => import('@/pages/admin'));
const Login = lazy(() => import('@/pages/login'));
const Dashboard = lazy(() => import('@/pages/dashboard'));
const Courses = lazy(() => import('@/pages/courses'));
const Course = lazy(() => import('@/pages/course'));
const Workspaces = lazy(() => import('@/pages/workspaces'));
const Workspace = lazy(() => import('@/pages/workspace'));
const Settings = lazy(() => import('@/pages/settings'));
const Review = lazy(() => import('@/pages/review'));
import {
  Redirect,
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Suspense fallback={<p className="p-8" role="status">Loading…</p>}><Switch>
        <Route path="/" component={Home} />
        <Route path="/login" component={Login} />
        <Route path="/app"><AppGuard><Dashboard /></AppGuard></Route>
        <Route path="/app/paths"><AppGuard><Courses /></AppGuard></Route>
        <Route path="/app/paths/:id">{(params) => <AppGuard><Course params={params} /></AppGuard>}</Route>
        <Route path="/app/courses"><Redirect to="/app/paths" replace /></Route>
        <Route path="/app/courses/:id">{(params) => <Redirect to={`/app/paths/${params.id}`} replace />}</Route>
        <Route path="/app/workspaces"><AppGuard><Workspaces /></AppGuard></Route>
        <Route path="/app/workspaces/:id">{(params) => <AppGuard><Workspace params={params} /></AppGuard>}</Route>
        <Route path="/app/settings"><AppGuard><Settings /></AppGuard></Route>
        <Route path="/app/review"><AppGuard><Review /></AppGuard></Route>
        <Route path="/admin" component={Admin} />
        <Route path="/study"><Redirect to="/?ask=fenn" replace /></Route>
        <Route component={NotFound} />
      </Switch></Suspense>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
          <AssistantLauncher />
        </WouterRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
