import { AuthProvider } from './auth/AuthContext';
import { AnalyticsProvider } from './analytics/AnalyticsContext';
import { LoginToggle } from './components/LoginToggle';
import { VideoGate } from './components/VideoGate';
import { EngagementChart } from './components/EngagementChart';
import { EventLog } from './components/EventLog';
import './App.css';

export default function App() {
  return (
    <AuthProvider>
      <AnalyticsProvider>
        <div className="app">
          <header className="app__header">
            <h1>MyEdSpace — Secure Livestream</h1>
            <LoginToggle />
          </header>
          <main className="app__main">
            <VideoGate />
            <EngagementChart />
            <EventLog />
          </main>
        </div>
      </AnalyticsProvider>
    </AuthProvider>
  );
}
