import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity, Server, Database, ExternalLink, RefreshCw,
  CheckCircle2, AlertTriangle, XCircle, LayoutDashboard,
  BarChart3, Zap, Layers, PlayCircle, ShieldCheck
} from 'lucide-react';

interface ServiceHealth {
  name: string;
  url: string;
  status: 'checking' | 'healthy' | 'unreachable' | 'degraded';
  details?: string;
  latency?: number;
  type: 'backend' | 'ai' | 'prometheus' | 'grafana';
}

interface LiveMetrics {
  heapUsedMB: number;
  heapMaxMB: number;
  heapPercent: number;
  uptimeSeconds: number;
  liveThreads: number;
  cpuUsagePercent: number;
  lastUpdated: Date;
}

export const AdminDashboardView: React.FC = () => {
  const [activeView, setActiveView] = useState<'embedded' | 'diagnostics'>('embedded');
  const [services, setServices] = useState<ServiceHealth[]>([
    { name: 'Spring Boot Backend', url: 'http://localhost:8080/actuator/health', status: 'checking', type: 'backend' },
    { name: 'FastAPI AI Microservice', url: 'http://localhost:8000/metrics', status: 'checking', type: 'ai' },
    { name: 'Prometheus TSDB', url: 'http://localhost:9090/-/healthy', status: 'checking', type: 'prometheus' },
    { name: 'Grafana Platform', url: 'http://localhost:3000/api/health', status: 'checking', type: 'grafana' },
  ]);
  const [metrics, setMetrics] = useState<LiveMetrics | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [iframeError, setIframeError] = useState(false);

  // Check health and retrieve live Spring Boot Actuator metrics
  const fetchHealthAndMetrics = useCallback(async () => {
    setIsRefreshing(true);

    // 1. Fetch Backend Actuator Metrics
    try {
      const startTime = performance.now();
      const healthRes = await fetch('/actuator/health', { cache: 'no-store' });
      const backendLatency = Math.round(performance.now() - startTime);

      let heapUsed = 0;
      let heapMax = 1;
      let uptime = 0;
      let threads = 0;
      let cpu = 0;

      if (healthRes.ok) {
        // Fetch specific metrics in parallel
        try {
          const [memUsedRes, memMaxRes, uptimeRes, threadsRes, cpuRes] = await Promise.allSettled([
            fetch('/actuator/metrics/jvm.memory.used?tag=area:heap').then(r => r.json()),
            fetch('/actuator/metrics/jvm.memory.max?tag=area:heap').then(r => r.json()),
            fetch('/actuator/metrics/process.uptime').then(r => r.json()),
            fetch('/actuator/metrics/jvm.threads.live').then(r => r.json()),
            fetch('/actuator/metrics/process.cpu.usage').then(r => r.json())
          ]);

          if (memUsedRes.status === 'fulfilled' && memUsedRes.value?.measurements?.[0]?.value) {
            heapUsed = Math.round(memUsedRes.value.measurements[0].value / (1024 * 1024));
          }
          if (memMaxRes.status === 'fulfilled' && memMaxRes.value?.measurements?.[0]?.value) {
            heapMax = Math.round(memMaxRes.value.measurements[0].value / (1024 * 1024));
          }
          if (uptimeRes.status === 'fulfilled' && uptimeRes.value?.measurements?.[0]?.value) {
            uptime = Math.round(uptimeRes.value.measurements[0].value);
          }
          if (threadsRes.status === 'fulfilled' && threadsRes.value?.measurements?.[0]?.value) {
            threads = Math.round(threadsRes.value.measurements[0].value);
          }
          if (cpuRes.status === 'fulfilled' && cpuRes.value?.measurements?.[0]?.value) {
            cpu = Number((cpuRes.value.measurements[0].value * 100).toFixed(1));
          }

          setMetrics({
            heapUsedMB: heapUsed,
            heapMaxMB: heapMax > 0 ? heapMax : 1024,
            heapPercent: heapMax > 0 ? Math.min(100, Math.round((heapUsed / heapMax) * 100)) : 0,
            uptimeSeconds: uptime,
            liveThreads: threads,
            cpuUsagePercent: cpu,
            lastUpdated: new Date()
          });
        } catch {
          // Ignore individual metric fetch errors
        }

        updateServiceStatus('backend', 'healthy', `${backendLatency}ms response`, backendLatency);
      } else {
        updateServiceStatus('backend', 'degraded', `Status ${healthRes.status}`);
      }
    } catch (e: any) {
      updateServiceStatus('backend', 'unreachable', 'Failed to reach /actuator');
    }

    // 2. Fetch AI Microservice Health
    try {
      const startAi = performance.now();
      await fetch('http://localhost:8000/metrics', { mode: 'no-cors' });
      const latency = Math.round(performance.now() - startAi);
      updateServiceStatus('ai', 'healthy', 'Active & serving', latency);
    } catch {
      updateServiceStatus('ai', 'unreachable', 'Service offline');
    }

    // 3. Check Prometheus
    try {
      const startProm = performance.now();
      await fetch('http://localhost:9090/-/healthy', { mode: 'no-cors' });
      const latency = Math.round(performance.now() - startProm);
      updateServiceStatus('prometheus', 'healthy', 'Scraping targets', latency);
    } catch {
      updateServiceStatus('prometheus', 'unreachable', 'Prometheus on :9090 offline');
    }

    // 4. Check Grafana
    try {
      const startGraf = performance.now();
      await fetch('http://localhost:3000/api/health', { mode: 'no-cors' });
      const latency = Math.round(performance.now() - startGraf);
      updateServiceStatus('grafana', 'healthy', 'Embedded renderer active', latency);
    } catch {
      updateServiceStatus('grafana', 'unreachable', 'Grafana on :3000 offline');
    }

    setIsRefreshing(false);
  }, []);

  const updateServiceStatus = (
    type: 'backend' | 'ai' | 'prometheus' | 'grafana',
    status: ServiceHealth['status'],
    details?: string,
    latency?: number
  ) => {
    setServices(prev =>
      prev.map(s => (s.type === type ? { ...s, status, details, latency } : s))
    );
  };

  useEffect(() => {
    fetchHealthAndMetrics();
    const timer = setInterval(fetchHealthAndMetrics, 10000);
    return () => clearInterval(timer);
  }, [fetchHealthAndMetrics]);

  const formatUptime = (seconds: number) => {
    if (!seconds) return 'Just started';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const getStatusBadge = (status: ServiceHealth['status']) => {
    switch (status) {
      case 'healthy':
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--color-online)', fontSize: '0.8rem', fontWeight: 600 }}>
            <CheckCircle2 size={14} /> UP
          </span>
        );
      case 'degraded':
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#f59e0b', fontSize: '0.8rem', fontWeight: 600 }}>
            <AlertTriangle size={14} /> DEGRADED
          </span>
        );
      case 'unreachable':
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--color-dnd)', fontSize: '0.8rem', fontWeight: 600 }}>
            <XCircle size={14} /> OFFLINE
          </span>
        );
      default:
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
            <RefreshCw size={14} className="spin" /> CHECKING
          </span>
        );
    }
  };

  return (
    <div
      style={{
        flex: 1,
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-canvas)',
        overflow: 'hidden'
      }}
    >
      {/* Top Header */}
      <header
        style={{
          padding: '16px 24px',
          background: 'var(--bg-surface-elevated)',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(235, 100, 37, 0.12)',
              color: '#eb6425',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(235, 100, 37, 0.25)'
            }}
          >
            <Activity size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h1 style={{ fontSize: '1.18rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Admin & Platform Monitoring
              </h1>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-xs)',
                  background: 'rgba(34, 197, 94, 0.12)',
                  color: 'var(--color-online)',
                  border: '1px solid rgba(34, 197, 94, 0.25)'
                }}
              >
                PROMETHEUS + GRAFANA
              </span>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
              Real-time telemetry, JVM memory heap, WebSocket traffic, and AI inference latency
            </p>
          </div>
        </div>

        {/* Header Right Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* View Toggle */}
          <div
            style={{
              display: 'flex',
              background: 'var(--bg-deepest)',
              borderRadius: 'var(--radius-md)',
              padding: '3px',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <button
              onClick={() => setActiveView('embedded')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                background: activeView === 'embedded' ? 'var(--bg-surface-active)' : 'transparent',
                color: activeView === 'embedded' ? 'var(--color-primary-accent)' : 'var(--text-secondary)',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <LayoutDashboard size={14} /> Grafana Dashboard
            </button>
            <button
              onClick={() => setActiveView('diagnostics')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                background: activeView === 'diagnostics' ? 'var(--bg-surface-active)' : 'transparent',
                color: activeView === 'diagnostics' ? 'var(--color-primary-accent)' : 'var(--text-secondary)',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <ShieldCheck size={14} /> Service Diagnostics
            </button>
          </div>

          {/* Refresh Button */}
          <button
            onClick={fetchHealthAndMetrics}
            disabled={isRefreshing}
            className="btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '34px', fontSize: '0.8rem' }}
            title="Refresh service health & metrics"
          >
            <RefreshCw size={14} className={isRefreshing ? 'spin' : ''} />
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </button>

          {/* Open Grafana Externally */}
          <a
            href="http://localhost:3000/d/chatmee-platform-overview/chatmee-platform-overview?orgId=1"
            target="_blank"
            rel="noreferrer"
            className="btn-primary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              height: '34px',
              fontSize: '0.8rem',
              textDecoration: 'none'
            }}
          >
            <span>Open Grafana</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </header>

      {/* Quick Status / Metrics Ribbon */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '12px',
          padding: '14px 24px',
          background: 'var(--bg-surface-card)',
          borderBottom: '1px solid var(--border-subtle)',
          flexShrink: 0
        }}
      >
        {/* Metric 1: JVM Heap */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
              JVM Heap Memory
            </span>
            <span style={{ fontSize: '0.78rem', fontFamily: 'var(--font-mono)', color: 'var(--color-primary-accent)', fontWeight: 600 }}>
              {metrics ? `${metrics.heapPercent}%` : '--'}
            </span>
          </div>
          <div style={{ width: '100%', height: '6px', background: 'var(--bg-deepest)', borderRadius: '3px', overflow: 'hidden' }}>
            <div
              style={{
                width: `${metrics?.heapPercent || 0}%`,
                height: '100%',
                background: (metrics?.heapPercent || 0) > 85 ? 'var(--color-dnd)' : 'var(--color-primary-accent)',
                transition: 'width 0.4s ease'
              }}
            />
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {metrics ? `${metrics.heapUsedMB} MB / ${metrics.heapMaxMB} MB max` : 'Connecting to Actuator...'}
          </span>
        </div>

        {/* Metric 2: Uptime */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
            Backend Uptime
          </span>
          <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
            {metrics ? formatUptime(metrics.uptimeSeconds) : '--'}
          </span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Spring Boot 3.3.4 (Micrometer Enabled)
          </span>
        </div>

        {/* Metric 3: Live Threads */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
            Active Threads
          </span>
          <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
            {metrics?.liveThreads !== undefined ? metrics.liveThreads : '--'}
          </span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            WebSocket & HTTP Workers
          </span>
        </div>

        {/* Metric 4: CPU Usage */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
            Process CPU Usage
          </span>
          <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
            {metrics?.cpuUsagePercent !== undefined ? `${metrics.cpuUsagePercent}%` : '--'}
          </span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            System load normal
          </span>
        </div>
      </div>

      {/* Main Content Area */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {activeView === 'embedded' ? (
          <div style={{ width: '100%', height: '100%', position: 'relative' }}>
            <iframe
              src="http://localhost:3000/d/chatmee-platform-overview/chatmee-platform-overview?orgId=1&kiosk=tv&theme=dark"
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                background: 'var(--bg-canvas)'
              }}
              title="Grafana Overview Dashboard"
              onError={() => setIframeError(true)}
            />

            {/* In case Grafana is not running yet */}
            {iframeError && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '24px',
                  background: 'var(--bg-canvas)',
                  textAlign: 'center'
                }}
              >
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: 'rgba(235, 100, 37, 0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '16px',
                    color: '#eb6425'
                  }}
                >
                  <BarChart3 size={32} />
                </div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                  Grafana Dashboard Container Not Detected
                </h3>
                <p style={{ maxWidth: '480px', fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '20px' }}>
                  The Grafana service container on port 3000 is not reachable yet. Start Grafana & Prometheus using Docker Desktop or the monitoring launch script.
                </p>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    onClick={() => {
                      setIframeError(false);
                      fetchHealthAndMetrics();
                    }}
                    className="btn-primary"
                    style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    <RefreshCw size={15} /> Retry Connection
                  </button>
                  <button
                    onClick={() => setActiveView('diagnostics')}
                    className="btn-secondary"
                  >
                    View Diagnostics
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Diagnostics View */
          <div
            style={{
              height: '100%',
              overflowY: 'auto',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '24px'
            }}
          >
            {/* Services Grid */}
            <div>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '14px' }}>
                ChatMee Infrastructure & Monitoring Components
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                {services.map(s => (
                  <div
                    key={s.type}
                    style={{
                      background: 'var(--bg-surface-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-md)',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: 'var(--radius-sm)',
                            background: 'var(--bg-deepest)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--color-primary-accent)'
                          }}
                        >
                          {s.type === 'backend' && <Server size={18} />}
                          {s.type === 'ai' && <Zap size={18} />}
                          {s.type === 'prometheus' && <Database size={18} />}
                          {s.type === 'grafana' && <BarChart3 size={18} />}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                            {s.name}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            {s.url}
                          </div>
                        </div>
                      </div>
                      <div>{getStatusBadge(s.status)}</div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      <span>{s.details || 'Standby'}</span>
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: 'var(--color-primary-accent)', display: 'flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}
                      >
                        Inspect <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Prometheus PromQL Quick Queries */}
            <div
              style={{
                background: 'var(--bg-surface-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '20px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    Prometheus Query Quick Links
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
                    Click any query below to inspect live time-series data directly in the Prometheus Expression Browser
                  </p>
                </div>
                <a
                  href="http://localhost:9090/graph"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem' }}
                >
                  <span>Open Prometheus UI</span>
                  <ExternalLink size={13} />
                </a>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {[
                  {
                    name: 'HTTP Server Requests Count',
                    query: 'http_server_requests_seconds_count',
                    desc: 'Total HTTP requests served by Spring Boot'
                  },
                  {
                    name: 'JVM Heap Memory Used',
                    query: 'jvm_memory_used_bytes{area="heap"}',
                    desc: 'Real-time JVM Heap consumption in bytes'
                  },
                  {
                    name: 'AI Microservice Request Rate',
                    query: 'rate(chatmee_ai_requests_total[1m])',
                    desc: 'FastAPI AI translation, summarization, and transcription requests'
                  },
                  {
                    name: 'GC Pauses Rate',
                    query: 'rate(jvm_gc_pause_seconds_sum[1m])',
                    desc: 'Garbage collection pause duration rate in seconds'
                  }
                ].map(q => (
                  <div
                    key={q.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      background: 'var(--bg-deepest)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {q.name}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {q.desc}
                      </div>
                    </div>
                    <a
                      href={`http://localhost:9090/graph?g0.expr=${encodeURIComponent(q.query)}&g0.tab=0`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-secondary"
                      style={{
                        padding: '4px 10px',
                        fontSize: '0.74rem',
                        fontFamily: 'var(--font-mono)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <PlayCircle size={13} /> Run Query
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Setup Instructions */}
            <div
              style={{
                background: 'rgba(235, 100, 37, 0.05)',
                border: '1px solid rgba(235, 100, 37, 0.2)',
                borderRadius: 'var(--radius-md)',
                padding: '20px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', color: '#eb6425' }}>
                <Layers size={18} />
                <h4 style={{ margin: 0, fontWeight: 700, fontSize: '0.94rem' }}>
                  Starting Prometheus & Grafana with Docker
                </h4>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: '0 0 12px 0' }}>
                Run the following command in the project root to spin up Prometheus (port 9090) and Grafana (port 3000) containers with automatic configuration provisioning:
              </p>
              <pre
                style={{
                  background: 'var(--bg-deepest)',
                  padding: '12px 16px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.8rem',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                  margin: 0,
                  overflowX: 'auto'
                }}
              >
                docker compose up -d prometheus grafana
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
