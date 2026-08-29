import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Users, 
  Search, 
  Eye, 
  ShoppingCart, 
  TrendingUp, 
  Filter, 
  Calendar, 
  Smartphone, 
  Monitor, 
  Tablet, 
  RotateCw, 
  Download, 
  Trash2, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  ArrowUpRight, 
  Sparkles, 
  Layers, 
  MessageSquare, 
  HelpCircle,
  X,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Globe,
  Radio,
  Activity,
  Wifi,
  User,
  ExternalLink,
  Copy,
  Check,
  SlidersHorizontal,
  FileText
} from 'lucide-react';
import { Product, VisitorLog, VisitorAnalyticsSummary, VisitorInteractionType, formatToGMT3 } from '../types';
import { fetchVisitorSummary, fetchVisitorLogs, triggerVisitorLogsCleanup, exportVisitorLogsToCSV, startVisitorPresenceHeartbeat } from '../lib/visitorTrackingService';
import { VisitorActivityHeatmap } from './VisitorActivityHeatmap';
import { TopViewedProductsBreakdown } from './TopViewedProductsBreakdown';

interface AdminVisitorAnalyticsProps {
  products: Product[];
  categories?: any[];
  theme?: 'light' | 'dark';
}

export const AdminVisitorAnalytics: React.FC<AdminVisitorAnalyticsProps> = ({
  products = [],
  categories = [],
  theme = 'dark'
}) => {
  const isDark = theme === 'dark';

  // Timeframe and Filters State
  const [timeframe, setTimeframe] = useState<'today' | 'yesterday' | '7days' | '30days' | '60days'>('30days');
  const [selectedProductId, setSelectedProductId] = useState<string>('ALL');
  const [selectedInteraction, setSelectedInteraction] = useState<VisitorInteractionType | 'ALL'>('ALL');
  const [selectedDevice, setSelectedDevice] = useState<string>('ALL');
  const [selectedUserType, setSelectedUserType] = useState<'ALL' | 'IDENTIFIED' | 'ANONYMOUS'>('ALL');
  const [selectedTimeOfDay, setSelectedTimeOfDay] = useState<'ALL' | 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT'>('ALL');
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState<'ALL' | 'WEEKDAYS' | 'WEEKENDS' | '0' | '1' | '2' | '3' | '4' | '5' | '6'>('ALL');
  const [selectedHour, setSelectedHour] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  // Table display & Pagination controls
  const [logsDisplayLimit, setLogsDisplayLimit] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Data State
  const [summary, setSummary] = useState<VisitorAnalyticsSummary | null>(null);
  const [logs, setLogs] = useState<VisitorLog[]>([]);
  const [totalLogsCount, setTotalLogsCount] = useState<number>(0);
  const [isLoadingSummary, setIsLoadingSummary] = useState<boolean>(true);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(true);
  const [isCleaning, setIsCleaning] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(new Date());
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(true);
  const [showLiveDrawer, setShowLiveDrawer] = useState<boolean>(false);

  // Selected Visitor Journey Modal
  const [selectedVisitorId, setSelectedVisitorId] = useState<string | null>(null);

  // Helper to get EAT (GMT+3) hour and day
  const getEATDetails = (dateStr: string) => {
    const d = new Date(dateStr);
    const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
    const eatDate = new Date(utc + (3600000 * 3));
    return {
      hour: eatDate.getHours(),
      day: eatDate.getDay() // 0=Sun, 1=Mon, ..., 6=Sat
    };
  };

  // Filter logs client-side by user type, time of day, day of week, hour
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      // User type filter
      if (selectedUserType === 'IDENTIFIED' && !log.userEmail && !log.userName) {
        return false;
      }
      if (selectedUserType === 'ANONYMOUS' && (log.userEmail || log.userName)) {
        return false;
      }

      // Time & Day filters (EAT GMT+3)
      if (selectedTimeOfDay !== 'ALL' || selectedDayOfWeek !== 'ALL' || selectedHour !== 'ALL') {
        const { hour, day } = getEATDetails(log.createdAt);

        // Time of Day check
        if (selectedTimeOfDay === 'MORNING' && (hour < 6 || hour >= 12)) return false;
        if (selectedTimeOfDay === 'AFTERNOON' && (hour < 12 || hour >= 17)) return false;
        if (selectedTimeOfDay === 'EVENING' && (hour < 17 || hour >= 22)) return false;
        if (selectedTimeOfDay === 'NIGHT' && (hour >= 6 && hour < 22)) return false;

        // Day of Week check
        if (selectedDayOfWeek === 'WEEKDAYS' && (day === 0 || day === 6)) return false;
        if (selectedDayOfWeek === 'WEEKENDS' && (day >= 1 && day <= 5)) return false;
        if (['0', '1', '2', '3', '4', '5', '6'].includes(selectedDayOfWeek) && day !== Number(selectedDayOfWeek)) return false;

        // Exact Hour check
        if (selectedHour !== 'ALL' && hour !== Number(selectedHour)) return false;
      }

      return true;
    });
  }, [logs, selectedUserType, selectedTimeOfDay, selectedDayOfWeek, selectedHour]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / logsDisplayLimit));

  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * logsDisplayLimit;
    return filteredLogs.slice(start, start + logsDisplayLimit);
  }, [filteredLogs, currentPage, logsDisplayLimit]);

  // Reset page to 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedProductId, selectedInteraction, selectedDevice, selectedUserType, selectedTimeOfDay, selectedDayOfWeek, selectedHour, searchQuery, timeframe, logsDisplayLimit]);

  const copyToClipboard = (text: string, identifier: string) => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text);
    setCopiedText(identifier);
    setTimeout(() => {
      setCopiedText((prev) => (prev === identifier ? null : prev));
    }, 2000);
  };

  // Load Analytics Summary
  const loadSummary = useCallback(async (isSilent = false) => {
    if (!isSilent) setIsLoadingSummary(true);
    try {
      const data = await fetchVisitorSummary(timeframe, customStartDate || undefined, customEndDate || undefined);
      setSummary(data);
      setLastRefreshedAt(new Date());
    } catch (err: any) {
      console.error('Error fetching visitor summary:', err);
    } finally {
      if (!isSilent) setIsLoadingSummary(false);
    }
  }, [timeframe, customStartDate, customEndDate]);

  // Load Filtered Visitor Logs
  const loadLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    try {
      const data = await fetchVisitorLogs({
        timeframe,
        productId: selectedProductId !== 'ALL' ? selectedProductId : undefined,
        interactionType: selectedInteraction !== 'ALL' ? selectedInteraction : undefined,
        deviceType: selectedDevice !== 'ALL' ? selectedDevice : undefined,
        searchQuery: searchQuery.trim() || undefined,
        startDate: customStartDate || undefined,
        endDate: customEndDate || undefined,
        limit: 300
      });
      setLogs(data.logs || []);
      setTotalLogsCount(data.total || 0);
    } catch (err: any) {
      console.error('Error fetching visitor logs:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  }, [timeframe, selectedProductId, selectedInteraction, selectedDevice, searchQuery, customStartDate, customEndDate]);

  // Register Admin presence heartbeat and setup auto-refresh + SSE real-time listener
  useEffect(() => {
    // Register this admin tab
    const stopHeartbeat = startVisitorPresenceHeartbeat({ isAdmin: true });

    // Initial fetch
    loadSummary();

    // Auto-refresh interval (every 8 seconds for true real-time)
    const interval = setInterval(() => {
      if (autoRefreshEnabled && document.visibilityState === 'visible') {
        loadSummary(true);
      }
    }, 8000);

    // Instant SSE Live Event Listener
    const handleLiveEvent = (e: Event) => {
      const customEvent = e as CustomEvent<any>;
      const payload = customEvent?.detail;
      if (!payload) return;

      if (payload.type === 'PRESENCE_PULSE' || (payload.type === 'COLLECTION_UPDATE' && payload.collection === 'visitor_logs')) {
        loadSummary(true);
      }
    };

    window.addEventListener('cloud-live-event', handleLiveEvent);

    return () => {
      stopHeartbeat();
      clearInterval(interval);
      window.removeEventListener('cloud-live-event', handleLiveEvent);
    };
  }, [loadSummary, autoRefreshEnabled]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadLogs();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  // Handle Manual Purge of Logs Older Than 60 Days (2-Month Retention Spec)
  const handlePurgeLogs = async () => {
    if (!window.confirm('Are you sure you want to purge visitor logs older than 60 days (2 months)? This will free up database space while preserving recent traffic data.')) {
      return;
    }
    setIsCleaning(true);
    try {
      const result = await triggerVisitorLogsCleanup(60);
      setStatusMessage({
        type: 'success',
        text: `Cleanup successful: ${result.deletedCount} expired logs (older than 2 months) were purged.`
      });
      await Promise.all([loadSummary(), loadLogs()]);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Cleanup failed: ${err.message || 'Error executing retention purge'}`
      });
    } finally {
      setIsCleaning(false);
      setTimeout(() => setStatusMessage(null), 5000);
    }
  };

  // Handle CSV Export
  const handleExportCSV = () => {
    if (logs.length === 0) {
      alert('No visitor logs to export with current filters.');
      return;
    }
    exportVisitorLogsToCSV(logs, `genuine_visitor_analytics_${timeframe}_${new Date().toISOString().substring(0, 10)}.csv`);
  };

  // Quick helper to filter by a specific product from the top product table
  const handleQuickFilterProduct = (productId: string) => {
    setSelectedProductId(productId);
    window.scrollTo({ top: 750, behavior: 'smooth' });
  };

  // Quick helper to filter by a specific search keyword from top searches
  const handleQuickFilterSearch = (keyword: string) => {
    setSearchQuery(keyword);
    setSelectedInteraction('SEARCH');
    window.scrollTo({ top: 750, behavior: 'smooth' });
  };

  // Find active product details for banner
  const activeSelectedProduct = useMemo(() => {
    if (!selectedProductId || selectedProductId === 'ALL') return null;
    return products.find(p => p.id === selectedProductId) || null;
  }, [selectedProductId, products]);

  // Selected Visitor Journey events
  const visitorJourneyLogs = useMemo(() => {
    if (!selectedVisitorId) return [];
    return logs
      .filter(l => l.visitorId === selectedVisitorId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [selectedVisitorId, logs]);

  // Format interaction badge with dark/light themes
  const renderInteractionBadge = (type: VisitorInteractionType) => {
    switch (type) {
      case 'PRODUCT_VIEW':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-blue-950/60 text-blue-300 border border-blue-800/60' 
              : 'bg-blue-50 text-blue-700 border border-blue-200/80'
          }`}>
            <Eye className="w-3 h-3 text-blue-500 dark:text-blue-400" /> Product View
          </span>
        );
      case 'SEARCH':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-amber-950/60 text-amber-300 border border-amber-800/60' 
              : 'bg-amber-50 text-amber-700 border border-amber-200/80'
          }`}>
            <Search className="w-3 h-3 text-amber-500 dark:text-amber-400" /> Search
          </span>
        );
      case 'ADD_TO_CART':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60' 
              : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
          }`}>
            <ShoppingCart className="w-3 h-3 text-emerald-500 dark:text-emerald-400" /> Add to Cart
          </span>
        );
      case 'REMOVE_FROM_CART':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-rose-950/60 text-rose-300 border border-rose-800/60' 
              : 'bg-rose-50 text-rose-700 border border-rose-200/80'
          }`}>
            Remove Cart
          </span>
        );
      case 'EXPRESS_BUY_OPEN':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-indigo-950/60 text-indigo-300 border border-indigo-800/60' 
              : 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
          }`}>
            <Sparkles className="w-3 h-3 text-indigo-500 dark:text-indigo-400" /> Express Buy
          </span>
        );
      case 'CHECKOUT_INITIATED':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-purple-950/60 text-purple-300 border border-purple-800/60' 
              : 'bg-purple-50 text-purple-700 border border-purple-200/80'
          }`}>
            Checkout
          </span>
        );
      case 'ORDER_PLACED':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-teal-950/60 text-teal-300 border border-teal-800/60' 
              : 'bg-teal-50 text-teal-800 border border-teal-200/80'
          }`}>
            <CheckCircle2 className="w-3 h-3 text-teal-500 dark:text-teal-400" /> Order Placed
          </span>
        );
      case 'CATEGORY_FILTER':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-slate-800 text-slate-300 border border-slate-700' 
              : 'bg-slate-100 text-slate-700 border border-slate-200'
          }`}>
            <Layers className="w-3 h-3 text-slate-400" /> Category
          </span>
        );
      case 'BRAND_FILTER':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-zinc-800 text-zinc-300 border border-zinc-700' 
              : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
          }`}>
            Brand
          </span>
        );
      case 'WHATSAPP_CLICK':
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-green-950/60 text-green-300 border border-green-800/60' 
              : 'bg-green-50 text-green-700 border border-green-200/80'
          }`}>
            <MessageSquare className="w-3 h-3 text-green-500 dark:text-green-400" /> WhatsApp
          </span>
        );
      case 'PAGE_VIEW':
      default:
        return (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            isDark 
              ? 'bg-slate-800 text-slate-400 border border-slate-700' 
              : 'bg-gray-100 text-gray-700 border border-gray-200'
          }`}>
            <Globe className="w-3 h-3 text-slate-400" /> Page Visit
          </span>
        );
    }
  };

  // Device icon helper
  const renderDeviceIcon = (device?: string) => {
    if (device === 'Mobile') return <Smartphone className={`w-3.5 h-3.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />;
    if (device === 'Tablet') return <Tablet className={`w-3.5 h-3.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />;
    return <Monitor className={`w-3.5 h-3.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />;
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header & Retention Notice */}
      <div className={`rounded-2xl border p-5 sm:p-6 shadow-sm transition-all ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isDark ? 'bg-blue-950/60 border border-blue-800/60 text-blue-400' : 'bg-blue-600/10 border border-blue-200 text-blue-600'
              }`}>
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h1 className={`text-xl sm:text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Visitor & Interaction Analytics
                </h1>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Track real visitor count, searched keywords, product views, and buyer journeys in real-time.
                </p>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Timeframe selector */}
            <div className={`flex items-center p-1 rounded-xl border text-xs font-medium ${
              isDark ? 'bg-slate-950/80 border-slate-800 text-slate-400' : 'bg-slate-100/80 border-slate-200/60 text-slate-600'
            }`}>
              <button
                type="button"
                onClick={() => setTimeframe('today')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeframe === 'today' 
                    ? (isDark ? 'bg-slate-800 text-blue-400 shadow-xs font-semibold' : 'bg-white text-blue-600 shadow-xs font-semibold')
                    : (isDark ? 'hover:text-white' : 'hover:text-slate-900')
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setTimeframe('yesterday')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeframe === 'yesterday' 
                    ? (isDark ? 'bg-slate-800 text-blue-400 shadow-xs font-semibold' : 'bg-white text-blue-600 shadow-xs font-semibold')
                    : (isDark ? 'hover:text-white' : 'hover:text-slate-900')
                }`}
              >
                Yesterday
              </button>
              <button
                type="button"
                onClick={() => setTimeframe('7days')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeframe === '7days' 
                    ? (isDark ? 'bg-slate-800 text-blue-400 shadow-xs font-semibold' : 'bg-white text-blue-600 shadow-xs font-semibold')
                    : (isDark ? 'hover:text-white' : 'hover:text-slate-900')
                }`}
              >
                7 Days
              </button>
              <button
                type="button"
                onClick={() => setTimeframe('30days')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeframe === '30days' 
                    ? (isDark ? 'bg-slate-800 text-blue-400 shadow-xs font-semibold' : 'bg-white text-blue-600 shadow-xs font-semibold')
                    : (isDark ? 'hover:text-white' : 'hover:text-slate-900')
                }`}
              >
                30 Days
              </button>
              <button
                type="button"
                onClick={() => setTimeframe('60days')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeframe === '60days' 
                    ? (isDark ? 'bg-slate-800 text-blue-400 shadow-xs font-semibold' : 'bg-white text-blue-600 shadow-xs font-semibold')
                    : (isDark ? 'hover:text-white' : 'hover:text-slate-900')
                }`}
              >
                60 Days (Max)
              </button>
            </div>

            {/* Live Auto-Refresh Status Pill */}
            <button
              type="button"
              onClick={() => setAutoRefreshEnabled(!autoRefreshEnabled)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
                autoRefreshEnabled
                  ? (isDark ? 'bg-emerald-950/40 text-emerald-300 border-emerald-800/60 hover:bg-emerald-900/40' : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100')
                  : (isDark ? 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700' : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200')
              }`}
              title={autoRefreshEnabled ? 'Real-time auto-refresh active (every 8s). Click to pause.' : 'Auto-refresh paused. Click to activate.'}
            >
              <span className={`w-2 h-2 rounded-full ${autoRefreshEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
              {autoRefreshEnabled ? 'Live Sync (8s)' : 'Sync Paused'}
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => { loadSummary(); loadLogs(); }}
              disabled={isLoadingSummary || isLoadingLogs}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors ${
                isDark 
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60' 
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
              title="Refresh Analytics Data Now"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isLoadingSummary || isLoadingLogs ? 'animate-spin text-blue-500' : ''}`} />
              Refresh
            </button>

            {/* Export CSV */}
            <button
              type="button"
              onClick={handleExportCSV}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors shadow-xs ${
                isDark 
                  ? 'bg-blue-600 hover:bg-blue-500 text-white' 
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
              title="Export Current Log Results to CSV"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>

            {/* Purge 60+ Days Button */}
            <button
              type="button"
              onClick={handlePurgeLogs}
              disabled={isCleaning}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                isDark 
                  ? 'bg-rose-950/40 hover:bg-rose-900/50 text-rose-400 border-rose-900/60' 
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
              }`}
              title="Purge logs older than 60 days to save space"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isCleaning ? 'Purging...' : 'Purge 60d+ Logs'}
            </button>
          </div>
        </div>

        {/* 2-Month Retention & Sync Banner */}
        <div className={`mt-4 pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
          isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
        }`}>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-medium border ${
              isDark 
                ? 'bg-emerald-950/50 text-emerald-400 border-emerald-800/50' 
                : 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
            }`}>
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              2-Month Max Retention Active
            </span>
            <span>Logs persist for 60 days maximum and auto-purge to save database space.</span>
          </div>
          <div className="flex items-center gap-3">
            <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
              Last updated: <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>{formatToGMT3(lastRefreshedAt).split(' ')[1]} EAT</strong>
            </span>
            <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
              Total logs: <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>{summary?.retentionInfo?.totalLogsStored || totalLogsCount}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Status Feedback Toast */}
      {statusMessage && (
        <div className={`p-4 rounded-xl text-sm font-medium flex items-center gap-2 ${
          statusMessage.type === 'success' 
            ? (isDark ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60' : 'bg-emerald-50 text-emerald-800 border border-emerald-200')
            : (isDark ? 'bg-rose-950/60 text-rose-300 border border-rose-800/60' : 'bg-rose-50 text-rose-800 border border-rose-200')
        }`}>
          {statusMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertCircle className="w-4 h-4 text-rose-500" />}
          {statusMessage.text}
        </div>
      )}

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Unique Visitors */}
        <div className={`rounded-2xl border p-5 shadow-sm relative overflow-hidden transition-all ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>Unique Visitors</span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              isDark ? 'bg-blue-950/60 text-blue-400 border border-blue-900/60' : 'bg-blue-50 text-blue-600'
            }`}>
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className={`text-2xl sm:text-3xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {summary?.uniqueVisitors ?? 0}
            </span>
            <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>in window</span>
          </div>
          <div className={`mt-3 pt-3 border-t flex items-center justify-between text-xs ${
            isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
          }`}>
            <span>Today: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{summary?.uniqueVisitorsToday ?? 0}</strong></span>
            <span>This Week: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{summary?.uniqueVisitorsWeek ?? 0}</strong></span>
          </div>
        </div>

        {/* Card 2: Real-Time Live Visitors & Traffic */}
        <div className={`rounded-2xl border p-5 shadow-sm relative overflow-hidden transition-all ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>Online Right Now</span>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowLiveDrawer(!showLiveDrawer)}
              className={`text-xs px-2 py-1 rounded-lg font-medium transition-colors flex items-center gap-1 ${
                isDark 
                  ? 'bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/60' 
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
              }`}
              title="Inspect Live Online Visitors"
            >
              <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-500" />
              Live List
            </button>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-500 dark:text-emerald-400 flex items-center gap-2">
              {summary?.liveOnlineNow !== undefined ? summary.liveOnlineNow : (summary?.liveVisitors15m ?? 0)}
            </span>
            <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {(summary?.liveOnlineNow ?? 0) === 1 ? 'active visitor tab' : 'active visitor tabs'}
            </span>
          </div>
          <div className={`mt-3 pt-3 border-t flex items-center justify-between text-xs ${
            isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
          }`}>
            <span title="Active within the last 15 minutes">15m Window: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{summary?.liveVisitors15m ?? 0}</strong></span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              {summary?.liveCustomersOnline ?? 0} customer{(summary?.liveCustomersOnline ?? 0) === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {/* Card 3: Product Views & Searches */}
        <div className={`rounded-2xl border p-5 shadow-sm relative overflow-hidden transition-all ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>Products Browsed</span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              isDark ? 'bg-amber-950/60 text-amber-400 border border-amber-900/60' : 'bg-amber-50 text-amber-600'
            }`}>
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className={`text-2xl sm:text-3xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {summary?.totalProductViews ?? 0}
            </span>
            <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>product views</span>
          </div>
          <div className={`mt-3 pt-3 border-t flex items-center justify-between text-xs ${
            isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
          }`}>
            <span>Searches: <strong className="text-amber-600 dark:text-amber-400">{summary?.totalSearches ?? 0}</strong></span>
            <span>Cart Adds: <strong className="text-emerald-600 dark:text-emerald-400">{summary?.totalCartAdds ?? 0}</strong></span>
          </div>
        </div>

        {/* Card 4: Conversion & Buyer Needs */}
        <div className={`rounded-2xl border p-5 shadow-sm relative overflow-hidden transition-all ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>View-to-Cart Rate</span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              isDark ? 'bg-purple-950/60 text-purple-400 border border-purple-900/60' : 'bg-purple-50 text-purple-600'
            }`}>
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-purple-600 dark:text-purple-400">
              {summary?.conversionRate ?? 0}%
            </span>
            <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>conversion rate</span>
          </div>
          <div className={`mt-3 pt-3 border-t flex items-center justify-between text-xs ${
            isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
          }`}>
            <span>Cart &rarr; Order: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{summary?.cartToOrderRate ?? 0}%</strong></span>
            <span>Orders: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{summary?.totalOrdersPlaced ?? 0}</strong></span>
          </div>
        </div>
      </div>

      {/* Real-Time Live Online Visitors Inspector Drawer / Box */}
      {(showLiveDrawer || (summary?.activeOnlineVisitors && summary.activeOnlineVisitors.length > 0)) && (
        <div className={`rounded-2xl border p-5 shadow-sm transition-all animate-fadeIn ${
          isDark ? 'bg-slate-900/90 border-emerald-900/40' : 'bg-emerald-50/40 border-emerald-200/80'
        }`}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-emerald-500 animate-ping inline-block" />
              <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${
                isDark ? 'text-emerald-400' : 'text-emerald-800'
              }`}>
                <Activity className="w-4 h-4" />
                Live Active Visitors Right Now ({summary?.activeOnlineVisitors?.length || 0})
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                isDark ? 'bg-slate-800 text-slate-300' : 'bg-white text-slate-600 border border-slate-200'
              }`}>
                Auto-refreshes every 8s
              </span>
            </div>
          </div>

          {(!summary?.activeOnlineVisitors || summary.activeOnlineVisitors.length === 0) ? (
            <div className={`text-center py-6 text-xs rounded-xl border border-dashed ${
              isDark ? 'border-slate-800 text-slate-400' : 'border-emerald-200 text-slate-500'
            }`}>
              No active visitors detected at this exact moment. When shoppers or staff open the store, their live session appears here immediately.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {summary.activeOnlineVisitors.map((visitor, idx) => (
                <div 
                  key={visitor.visitorId || idx}
                  className={`p-3.5 rounded-xl border transition-all ${
                    isDark 
                      ? 'bg-slate-950/80 border-slate-800 hover:border-emerald-800/60' 
                      : 'bg-white border-slate-200 hover:border-emerald-300 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                      visitor.isAdmin 
                        ? (isDark ? 'bg-purple-950/60 text-purple-300 border border-purple-800/50' : 'bg-purple-50 text-purple-700 border border-purple-200')
                        : (isDark ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/50' : 'bg-emerald-50 text-emerald-700 border border-emerald-200')
                    }`}>
                      {visitor.isAdmin ? <UserCheck className="w-3 h-3 text-purple-400" /> : <Users className="w-3 h-3 text-emerald-400" />}
                      {visitor.isAdmin ? 'Admin / Staff' : 'Customer'}
                    </span>

                    <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {visitor.secondsAgo <= 5 ? 'Active now' : `${visitor.secondsAgo}s ago`}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Current Page:</span>
                      <span className={`font-mono text-[11px] font-medium truncate max-w-[170px] ${
                        isDark ? 'text-slate-200' : 'text-slate-800'
                      }`} title={visitor.pageUrl}>
                        {visitor.pageUrl === '/' ? 'Storefront Home' : visitor.pageUrl}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Device & Browser:</span>
                      <span className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {visitor.deviceType} • {visitor.browser}
                      </span>
                    </div>

                    {visitor.userName && (
                      <div className="flex items-center justify-between">
                        <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>User:</span>
                        <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                          {visitor.userName}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Visitor Activity Heatmap Section (Peak Hours, Peak Days & Server Load Optimization) */}
      <VisitorActivityHeatmap 
        heatmapData={summary?.activityHeatmap}
        timeframe={timeframe}
        onTimeframeChange={setTimeframe}
        isDark={isDark}
      />

      {/* Deep Insights Leaderboards: Top Searched Keywords & Most Viewed Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Top Search Queries Leaderboard */}
        <div className={`rounded-2xl border p-5 sm:p-6 shadow-sm flex flex-col justify-between transition-all ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
        }`}>
          <div>
            <div className={`flex items-center justify-between mb-4 pb-3 border-b ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
              <div className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  isDark ? 'bg-amber-950/60 text-amber-400 border border-amber-900/60' : 'bg-amber-50 text-amber-600'
                }`}>
                  <Search className="w-3.5 h-3.5" />
                </div>
                <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Top Search Queries</h3>
              </div>
              <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>Buyer Demand Evaluation</span>
            </div>

            {summary?.topSearches && summary.topSearches.length > 0 ? (
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {summary.topSearches.slice(0, 8).map((s, idx) => (
                  <div 
                    key={idx}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-colors group cursor-pointer ${
                      isDark 
                        ? 'bg-slate-800/60 hover:bg-amber-950/30 border-slate-700/60 hover:border-amber-700/50' 
                        : 'bg-slate-50 hover:bg-amber-50/50 border-slate-100 hover:border-amber-200'
                    }`}
                    onClick={() => handleQuickFilterSearch(s.query)}
                    title={`Click to filter logs for "${s.query}"`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-5 h-5 rounded-md border text-[10px] font-bold flex items-center justify-center ${
                        isDark ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
                      }`}>
                        #{idx + 1}
                      </span>
                      <span className={`text-sm font-semibold truncate ${
                        isDark ? 'text-slate-200 group-hover:text-amber-400' : 'text-slate-800 group-hover:text-amber-700'
                      }`}>
                        {s.query}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs shrink-0">
                      <span className={`font-semibold px-2 py-0.5 rounded-md border ${
                        isDark ? 'bg-slate-900 text-slate-200 border-slate-700' : 'bg-white text-slate-900 border-slate-200'
                      }`}>
                        {s.count} searches
                      </span>
                      <ChevronRight className={`w-3.5 h-3.5 transition-all group-hover:translate-x-0.5 ${
                        isDark ? 'text-slate-500 group-hover:text-amber-400' : 'text-slate-400 group-hover:text-amber-600'
                      }`} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={`py-12 text-center text-sm ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                No search queries recorded in this timeframe yet.
              </div>
            )}
          </div>
          <div className={`mt-4 pt-3 border-t text-xs flex items-center justify-between ${
            isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
          }`}>
            <span>Tip: Click any query to view matching visitor interaction logs below.</span>
          </div>
        </div>

        {/* Right: Top Viewed Products with Search-Query Correlation & Trending Badges */}
        <TopViewedProductsBreakdown
          products={summary?.topProducts || []}
          onSelectProduct={handleQuickFilterProduct}
          onSelectSearchQuery={handleQuickFilterSearch}
          isDark={isDark}
        />
      </div>

      {/* Device & Category Trend Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Device Distribution */}
        <div className={`rounded-2xl border p-5 shadow-sm transition-all ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
        }`}>
          <h3 className={`text-sm font-bold mb-3 flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            <Smartphone className={`w-4 h-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
            Device Distribution
          </h3>
          <div className="space-y-3">
            {(summary?.deviceBreakdown || []).map((dev) => (
              <div key={dev.device} className="space-y-1">
                <div className={`flex justify-between text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  <span className="flex items-center gap-1.5">
                    {renderDeviceIcon(dev.device)}
                    {dev.device}
                  </span>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{dev.count} ({dev.percentage}%)</span>
                </div>
                <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                  <div 
                    className={`h-full rounded-full ${
                      dev.device === 'Mobile' ? 'bg-blue-500' : dev.device === 'Desktop' ? 'bg-indigo-500' : 'bg-slate-400'
                    }`}
                    style={{ width: `${Math.max(4, dev.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Product Categories Breakdown */}
        <div className={`lg:col-span-2 rounded-2xl border p-5 shadow-sm transition-all ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
        }`}>
          <h3 className={`text-sm font-bold mb-3 flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            <Layers className={`w-4 h-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
            Category Interest Breakdown
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(summary?.topCategories || []).slice(0, 8).map((cat) => (
              <div key={cat.category} className={`p-3 rounded-xl border ${
                isDark ? 'bg-slate-800/60 border-slate-700/60' : 'bg-slate-50 border-slate-100'
              }`}>
                <p className={`text-xs font-semibold truncate ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>{cat.category}</p>
                <p className="text-lg font-bold text-blue-500 dark:text-blue-400 mt-1">{cat.count}</p>
                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{cat.percentage}% of views</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* =========================================================================
          FILTERS BY PRODUCT VIEWED & INTERACTIONS
          ========================================================================= */}
      <div className={`rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4 transition-all ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className={`text-base font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <Filter className="w-4 h-4 text-blue-500 dark:text-blue-400" />
              Filter Visitor Activity Logs
            </h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Real-time stream of all user interactions, searches, products viewed, cart activity, and WhatsApp inquiries.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Clear Filters Button */}
            {(selectedProductId !== 'ALL' || selectedInteraction !== 'ALL' || selectedDevice !== 'ALL' || selectedUserType !== 'ALL' || selectedTimeOfDay !== 'ALL' || selectedDayOfWeek !== 'ALL' || selectedHour !== 'ALL' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedProductId('ALL');
                  setSelectedInteraction('ALL');
                  setSelectedDevice('ALL');
                  setSelectedUserType('ALL');
                  setSelectedTimeOfDay('ALL');
                  setSelectedDayOfWeek('ALL');
                  setSelectedHour('ALL');
                  setSearchQuery('');
                }}
                className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors ${
                  isDark 
                    ? 'bg-blue-950/50 text-blue-400 hover:bg-blue-900/60 border border-blue-900/60' 
                    : 'bg-blue-50 text-blue-600 hover:text-blue-800 border border-blue-200'
                }`}
              >
                <X className="w-3.5 h-3.5" />
                Reset All Filters
              </button>
            )}

            <button
              type="button"
              onClick={() => exportVisitorLogsToCSV(filteredLogs)}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors border shadow-2xs ${
                isDark 
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' 
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Quick Interaction Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: 'ALL', label: 'All Interactions', count: summary?.totalVisits },
            { id: 'PRODUCT_VIEW', label: '👁️ Product Views', count: summary?.totalProductViews },
            { id: 'SEARCH', label: '🔍 Searches', count: summary?.totalSearches },
            { id: 'ADD_TO_CART', label: '🛒 Add to Cart', count: summary?.totalCartAdds },
            { id: 'ORDER_PLACED', label: '✅ Orders Placed', count: summary?.totalOrdersPlaced },
            { id: 'WHATSAPP_CLICK', label: '💬 WhatsApp', count: logs.filter((l) => l.interactionType === 'WHATSAPP_CLICK').length }
          ].map((pill) => {
            const isSelected = selectedInteraction === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setSelectedInteraction(pill.id as any)}
                className={`text-xs px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
                  isSelected
                    ? isDark
                      ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-400'
                      : 'bg-blue-600 text-white shadow-sm'
                    : isDark
                      ? 'bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>{pill.label}</span>
                {typeof pill.count === 'number' && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSelected ? 'bg-blue-800 text-blue-100' : isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {pill.count.toLocaleString()}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Detailed Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* 1. FILTER BY PRODUCT VIEWED */}
          <div>
            <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Filter by Product
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className={`w-full text-xs rounded-xl px-3 py-2 font-medium border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                isDark 
                  ? 'bg-slate-950 border-slate-800 text-slate-200' 
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <option value="ALL">📦 All Products ({products.length})</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name.length > 35 ? p.name.substring(0, 35) + '...' : p.name} — TZS {(p.price || 0).toLocaleString()}
                </option>
              ))}
            </select>
          </div>

          {/* 2. FILTER BY USER TYPE */}
          <div>
            <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              User Profile Type
            </label>
            <select
              value={selectedUserType}
              onChange={(e) => setSelectedUserType(e.target.value as any)}
              className={`w-full text-xs rounded-xl px-3 py-2 font-medium border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                isDark 
                  ? 'bg-slate-950 border-slate-800 text-slate-200' 
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <option value="ALL">👥 All Visitors</option>
              <option value="IDENTIFIED">👤 Identified Customers Only</option>
              <option value="ANONYMOUS">🕵️ Anonymous Guests Only</option>
            </select>
          </div>

          {/* 3. FILTER BY DEVICE */}
          <div>
            <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Device Type
            </label>
            <select
              value={selectedDevice}
              onChange={(e) => setSelectedDevice(e.target.value)}
              className={`w-full text-xs rounded-xl px-3 py-2 font-medium border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                isDark 
                  ? 'bg-slate-950 border-slate-800 text-slate-200' 
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <option value="ALL">📱 All Devices</option>
              <option value="Mobile">Mobile Phone</option>
              <option value="Desktop">Desktop / Laptop</option>
              <option value="Tablet">Tablet</option>
            </select>
          </div>

          {/* 4. KEYWORD & SEARCH FILTER */}
          <div>
            <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Search Keyword / Visitor ID
            </label>
            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-2.5 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
              <input
                type="text"
                placeholder="Search keyword, email, IP..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full text-xs rounded-xl pl-8 pr-8 py-2 border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                  isDark 
                    ? 'bg-slate-950 border-slate-800 text-slate-200 placeholder-slate-500' 
                    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className={`absolute right-2.5 top-2.5 ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 5. LOGS PER PAGE */}
          <div>
            <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Display Limit
            </label>
            <select
              value={logsDisplayLimit}
              onChange={(e) => setLogsDisplayLimit(Number(e.target.value))}
              className={`w-full text-xs rounded-xl px-3 py-2 font-medium border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                isDark 
                  ? 'bg-slate-950 border-slate-800 text-slate-200' 
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <option value={25}>25 logs / view</option>
              <option value={50}>50 logs / view</option>
              <option value={100}>100 logs / view</option>
              <option value={200}>200 logs / view</option>
              <option value={300}>300 logs (Maximum)</option>
            </select>
          </div>
        </div>

        {/* TIME & SCHEDULE-BASED FILTERS ROW */}
        <div className={`p-3.5 rounded-xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
          isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50/80 border-slate-200'
        }`}>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-500 shrink-0" />
            <div>
              <span className={`text-xs font-bold block ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                Time of Day & Day Schedule (EAT GMT+3)
              </span>
              <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Drill down by customer peak shopping hours & weekdays
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Time of Day Buttons */}
            <div className="flex items-center gap-1 bg-slate-200 dark:bg-slate-900 p-1 rounded-xl">
              {[
                { id: 'ALL', label: '24h All' },
                { id: 'MORNING', label: '🌅 Morning (06-12)' },
                { id: 'AFTERNOON', label: '☀️ Afternoon (12-17)' },
                { id: 'EVENING', label: '🌆 Evening (17-22)' },
                { id: 'NIGHT', label: '🌙 Night (22-06)' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTimeOfDay(t.id as any)}
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-all ${
                    selectedTimeOfDay === t.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isDark
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Day of Week Selector */}
            <select
              value={selectedDayOfWeek}
              onChange={(e) => setSelectedDayOfWeek(e.target.value as any)}
              className={`text-xs rounded-xl px-3 py-1.5 font-medium border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <option value="ALL">📅 All Days</option>
              <option value="WEEKDAYS">💼 Weekdays (Mon - Fri)</option>
              <option value="WEEKENDS">🏖️ Weekends (Sat - Sun)</option>
              <option value="1">Monday</option>
              <option value="2">Tuesday</option>
              <option value="3">Wednesday</option>
              <option value="4">Thursday</option>
              <option value="5">Friday</option>
              <option value="6">Saturday</option>
              <option value="0">Sunday</option>
            </select>

            {/* Exact Hour Selector */}
            <select
              value={selectedHour}
              onChange={(e) => setSelectedHour(e.target.value)}
              className={`text-xs rounded-xl px-3 py-1.5 font-medium border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <option value="ALL">⏱️ All Hours</option>
              {Array.from({ length: 24 }, (_, i) => {
                const hourStr = i.toString().padStart(2, '0') + ':00';
                return (
                  <option key={i} value={i.toString()}>
                    {hourStr} EAT
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Selected Product Banner Indicator */}
        {activeSelectedProduct && (
          <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
            isDark 
              ? 'bg-blue-950/40 border-blue-900/60' 
              : 'bg-blue-50/80 border-blue-200'
          }`}>
            <div className="flex items-center gap-3 min-w-0">
              {activeSelectedProduct.image && (
                <img 
                  src={activeSelectedProduct.image} 
                  alt={activeSelectedProduct.name} 
                  className={`w-10 h-10 rounded-lg object-contain p-0.5 shrink-0 border ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-blue-200'
                  }`}
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="min-w-0">
                <p className={`text-xs font-bold truncate ${isDark ? 'text-blue-300' : 'text-blue-950'}`}>
                  Filtered by Product: {activeSelectedProduct.name}
                </p>
                <p className={`text-[11px] ${isDark ? 'text-blue-400' : 'text-blue-700'}`}>
                  Category: {activeSelectedProduct.category} • Price: TZS {(activeSelectedProduct.price || 0).toLocaleString()} • Stock: {activeSelectedProduct.stock}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedProductId('ALL')}
              className={`text-xs font-semibold px-2.5 py-1 rounded-lg border shrink-0 transition-colors ${
                isDark 
                  ? 'bg-slate-900 text-blue-400 border-blue-900 hover:bg-slate-800' 
                  : 'bg-white text-blue-700 border-blue-200 shadow-2xs hover:bg-blue-50'
              }`}
            >
              Clear Product Filter
            </button>
          </div>
        )}
      </div>

      {/* =========================================================================
          DETAILED VISITOR LOGS ACTIVITY TABLE WITH INLINE SCROLL & STICKY HEADER
          ========================================================================= */}
      <div className={`rounded-2xl border shadow-sm overflow-hidden transition-all flex flex-col ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
      }`}>
        {/* Table Title and Summary Header */}
        <div className={`p-4 sm:p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-100 bg-slate-50/50'
        }`}>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className={`text-sm font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <Activity className="w-4 h-4 text-emerald-500 animate-pulse" />
              Real Visitor Interaction Stream
            </h3>
            <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
              isDark ? 'bg-blue-950/80 text-blue-300 border-blue-800/60' : 'bg-blue-50 text-blue-700 border-blue-200'
            }`}>
              Showing {filteredLogs.length > 0 ? (currentPage - 1) * logsDisplayLimit + 1 : 0} - {Math.min(currentPage * logsDisplayLimit, filteredLogs.length)} of {filteredLogs.length} logs
            </span>
            {totalLogsCount > filteredLogs.length && (
              <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                ({totalLogsCount} total in database)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className={`flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <Clock className="w-3.5 h-3.5 text-blue-500" />
              EAT (GMT+3)
            </span>
          </div>
        </div>

        {isLoadingLogs ? (
          <div className="py-20 text-center">
            <RotateCw className="w-6 h-6 animate-spin text-blue-500 mx-auto mb-2" />
            <p className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Loading visitor activity stream...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-16 text-center">
            <AlertCircle className={`w-8 h-8 mx-auto mb-2 ${isDark ? 'text-slate-600' : 'text-slate-300'}`} />
            <p className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>No Visitor Logs Match the Filter</p>
            <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>
              Try resetting your filters or adjusting the timeframe.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedProductId('ALL');
                setSelectedInteraction('ALL');
                setSelectedDevice('ALL');
                setSelectedUserType('ALL');
                setSearchQuery('');
              }}
              className="mt-3 text-xs font-bold text-blue-600 hover:underline inline-block"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          /* INLINE SCROLL CONTAINER PREVENTING OVERFLOWING UNENDED LINES */
          <div className="overflow-x-auto max-h-[520px] overflow-y-auto relative scrollbar-thin divide-y">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead className={`sticky top-0 z-10 backdrop-blur-md shadow-xs ${
                isDark ? 'bg-slate-950/95 text-slate-400 border-b border-slate-800' : 'bg-slate-50/95 text-slate-600 border-b border-slate-200'
              }`}>
                <tr className="text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4 w-[160px]">Time (EAT)</th>
                  <th className="py-3 px-4 w-[180px]">Visitor / User</th>
                  <th className="py-3 px-4 w-[150px]">Interaction</th>
                  <th className="py-3 px-4 min-w-[220px]">Target Details</th>
                  <th className="py-3 px-4 w-[140px]">Device</th>
                  <th className="py-3 px-4 text-right w-[110px]">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs ${isDark ? 'divide-slate-800/80' : 'divide-slate-100'}`}>
                {paginatedLogs.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  return (
                    <React.Fragment key={log.id}>
                      <tr className={`transition-colors ${
                        isExpanded
                          ? isDark ? 'bg-blue-950/30' : 'bg-blue-50/40'
                          : isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/60'
                      }`}>
                        {/* Timestamp */}
                        <td className={`py-3 px-4 whitespace-nowrap font-mono text-[11px] ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          <div className="flex items-center gap-1.5">
                            <Clock className={`w-3.5 h-3.5 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
                            <span>{formatToGMT3(log.createdAt)}</span>
                          </div>
                        </td>

                        {/* Visitor ID & User */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className={`font-mono text-[11px] font-semibold truncate max-w-[120px] ${isDark ? 'text-slate-200' : 'text-slate-800'}`} title={log.visitorId}>
                              {log.visitorId.slice(0, 14)}...
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(log.visitorId, `vid-${log.id}`)}
                              className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors ${
                                copiedText === `vid-${log.id}` ? 'text-emerald-500' : 'text-slate-400'
                              }`}
                              title="Copy Full Visitor ID"
                            >
                              {copiedText === `vid-${log.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </div>
                          {log.userEmail ? (
                            <span className="text-[10px] text-blue-500 dark:text-blue-400 font-medium block truncate max-w-[140px]" title={log.userEmail}>
                              {log.userName || log.userEmail}
                            </span>
                          ) : (
                            <span className={`text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Anonymous Guest</span>
                          )}
                        </td>

                        {/* Interaction Type Badge */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {renderInteractionBadge(log.interactionType)}
                        </td>

                        {/* Target Details (Product or Search Query) with clean truncation */}
                        <td className="py-3 px-4">
                          {log.interactionType === 'SEARCH' ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`font-semibold px-2 py-0.5 rounded border max-w-[180px] truncate block ${
                                isDark 
                                  ? 'bg-amber-950/60 text-amber-300 border-amber-800/60' 
                                  : 'bg-amber-50 text-amber-900 border-amber-200'
                              }`} title={log.searchQuery}>
                                "{log.searchQuery}"
                              </span>
                              <span className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>
                                ({log.searchResultsCount || 0} res)
                              </span>
                            </div>
                          ) : log.productName ? (
                            <div className="flex items-center gap-2 min-w-0 max-w-[260px]">
                              {log.productImage && (
                                <img 
                                  src={log.productImage} 
                                  alt={log.productName} 
                                  className={`w-7 h-7 rounded object-contain p-0.5 shrink-0 border ${
                                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
                                  }`} 
                                  referrerPolicy="no-referrer"
                                />
                              )}
                              <div className="min-w-0">
                                <span className={`font-semibold truncate block text-[11px] ${isDark ? 'text-slate-200' : 'text-slate-900'}`} title={log.productName}>
                                  {log.productName}
                                </span>
                                <span className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                  {log.productCategory || 'General'} • TZS {(log.productPrice || 0).toLocaleString()}
                                </span>
                              </div>
                            </div>
                          ) : log.categoryFilter ? (
                            <span className={isDark ? 'text-slate-300 font-medium' : 'text-slate-700 font-medium'}>
                              Category: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{log.categoryFilter}</strong>
                            </span>
                          ) : (
                            <span className={`truncate block max-w-[220px] font-mono text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`} title={log.pageUrl}>
                              {log.pageUrl || '/'}
                            </span>
                          )}
                        </td>

                        {/* Device & Browser */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className={`flex items-center gap-1.5 font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                            {renderDeviceIcon(log.deviceType)}
                            <span>{log.deviceType || 'Desktop'}</span>
                          </div>
                          <span className={`text-[10px] block ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                            {log.browser || 'Browser'} • {log.os || 'OS'}
                          </span>
                        </td>

                        {/* Actions: View Journey & Inline Expand */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                              className={`p-1.5 rounded-lg border transition-colors ${
                                isExpanded
                                  ? isDark ? 'bg-blue-900/60 text-blue-300 border-blue-700' : 'bg-blue-100 text-blue-700 border-blue-300'
                                  : isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                              }`}
                              title={isExpanded ? 'Collapse Log Details' : 'Expand Full Diagnostics'}
                            >
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedVisitorId(log.visitorId)}
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg transition-colors ${
                                isDark 
                                  ? 'bg-blue-950/50 hover:bg-blue-900/60 text-blue-400 border border-blue-900/50' 
                                  : 'bg-blue-50/80 hover:bg-blue-100 text-blue-600 hover:text-blue-800'
                              }`}
                              title="View Full Visitor Journey Timeline"
                            >
                              Journey
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Diagnostic Accordion Row */}
                      {isExpanded && (
                        <tr className={`${isDark ? 'bg-slate-950/90' : 'bg-slate-50/90'}`}>
                          <td colSpan={6} className="p-4 border-t border-b border-blue-500/20">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                              {/* Column 1: Path & URL */}
                              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                                <h4 className="font-bold text-[11px] uppercase tracking-wider text-blue-500 mb-1.5 flex items-center gap-1">
                                  <Globe className="w-3.5 h-3.5" /> Full URL & Navigation
                                </h4>
                                <div className="space-y-1 font-mono text-[11px]">
                                  <p className="break-all text-slate-300">
                                    <span className="text-slate-500">Path: </span>{log.pageUrl || '/'}
                                  </p>
                                  {log.referrer && (
                                    <p className="break-all text-slate-300">
                                      <span className="text-slate-500">Referrer: </span>{log.referrer}
                                    </p>
                                  )}
                                  {log.ipAddress && (
                                    <p className="text-slate-300">
                                      <span className="text-slate-500">IP: </span>{log.ipAddress}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Column 2: User Identification & Session */}
                              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                                <h4 className="font-bold text-[11px] uppercase tracking-wider text-blue-500 mb-1.5 flex items-center gap-1">
                                  <User className="w-3.5 h-3.5" /> Identity & Session ID
                                </h4>
                                <div className="space-y-1 text-[11px]">
                                  <p className="font-mono text-slate-300">
                                    <span className="text-slate-500">Visitor ID: </span>{log.visitorId}
                                  </p>
                                  {log.sessionId && (
                                    <p className="font-mono text-slate-300">
                                      <span className="text-slate-500">Session ID: </span>{log.sessionId}
                                    </p>
                                  )}
                                  {log.userEmail && (
                                    <p className="text-blue-400 font-semibold">
                                      <span className="text-slate-500">User: </span>{log.userName} ({log.userEmail})
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Column 3: Raw Payload / Metadata */}
                              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                                <h4 className="font-bold text-[11px] uppercase tracking-wider text-blue-500 mb-1.5 flex items-center gap-1">
                                  <FileText className="w-3.5 h-3.5" /> Interaction Metadata
                                </h4>
                                <div className="space-y-1 font-mono text-[11px] text-slate-300 max-h-[100px] overflow-y-auto">
                                  {log.metadata && Object.keys(log.metadata).length > 0 ? (
                                    <pre className="text-[10px] leading-tight whitespace-pre-wrap">{JSON.stringify(log.metadata, null, 2)}</pre>
                                  ) : (
                                    <p className="text-slate-500 italic">No extra metadata attached.</p>
                                  )}
                                  {((log as any).userAgent || log.browser) && (
                                    <p className="text-[10px] text-slate-400 break-all pt-1 border-t border-slate-800">
                                      <span className="text-slate-500">Client: </span>{(log as any).userAgent || `${log.browser || 'Unknown'} on ${log.os || 'Unknown'}`}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINATION CONTROLS FOOTER */}
        {filteredLogs.length > 0 && totalPages > 1 && (
          <div className={`p-3 sm:px-5 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-xs ${
            isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-100 bg-slate-50/50'
          }`}>
            <span className={`text-slate-400 text-[11px]`}>
              Page <strong className={isDark ? 'text-white' : 'text-slate-900'}>{currentPage}</strong> of <strong className={isDark ? 'text-white' : 'text-slate-900'}>{totalPages}</strong>
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className={`px-3 py-1 rounded-lg font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  isDark 
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' 
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Previous
              </button>

              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum = i + 1;
                if (totalPages > 5) {
                  if (currentPage > 3 && currentPage < totalPages - 2) {
                    pageNum = currentPage - 2 + i;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  }
                }
                const isActive = pageNum === currentPage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-7 h-7 rounded-lg font-bold text-xs transition-colors ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-xs'
                        : isDark
                          ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className={`px-3 py-1 rounded-lg font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  isDark 
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' 
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          VISITOR JOURNEY MODAL / DRAWER
          ========================================================================= */}
      {selectedVisitorId && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={`rounded-2xl border w-full max-w-2xl max-h-[85vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${
            isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Modal Header */}
            <div className={`p-5 border-b flex items-center justify-between ${
              isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50/50 border-slate-100'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Visitor Journey Timeline
                  </h3>
                  <p className={`text-xs font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    ID: {selectedVisitorId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVisitorId(null)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                  isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Chronological Journey Steps */}
            <div className="p-6 overflow-y-auto space-y-4">
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Step-by-step chronology of this visitor's searches, viewed products, and cart actions:
              </p>

              {visitorJourneyLogs.length === 0 ? (
                <div className={`py-8 text-center text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                  No detailed steps found for this visitor in the current cached query.
                </div>
              ) : (
                <div className={`relative pl-6 border-l-2 space-y-6 ${isDark ? 'border-blue-900/80' : 'border-blue-200'}`}>
                  {visitorJourneyLogs.map((step, idx) => (
                    <div key={step.id} className="relative group">
                      {/* Timeline node */}
                      <div className={`absolute -left-[31px] top-1 w-4 h-4 rounded-full border-2 border-blue-500 flex items-center justify-center ${
                        isDark ? 'bg-slate-900' : 'bg-white'
                      }`}>
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                      </div>

                      <div className={`p-3 rounded-xl border space-y-1.5 ${
                        isDark ? 'bg-slate-800/60 border-slate-700/60' : 'bg-slate-50 border-slate-100'
                      }`}>
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className={`font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Step {idx + 1}</span>
                            {renderInteractionBadge(step.interactionType)}
                          </div>
                          <span className={`text-[11px] font-mono flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            <Clock className="w-3 h-3 text-blue-500" />
                            {formatToGMT3(step.createdAt)} EAT
                          </span>
                        </div>

                        {step.productName && (
                          <div className="flex items-center gap-2 pt-1">
                            {step.productImage && (
                              <img 
                                src={step.productImage} 
                                alt={step.productName} 
                                className={`w-8 h-8 rounded object-contain p-0.5 border ${
                                  isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
                                }`}
                                referrerPolicy="no-referrer"
                              />
                            )}
                            <div>
                              <p className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>{step.productName}</p>
                              <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>TZS {(step.productPrice || 0).toLocaleString()}</p>
                            </div>
                          </div>
                        )}

                        {step.searchQuery && (
                          <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                            Searched: <strong className="text-amber-500 dark:text-amber-400">"{step.searchQuery}"</strong> ({step.searchResultsCount || 0} results)
                          </p>
                        )}

                        {step.categoryFilter && (
                          <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                            Selected Category: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{step.categoryFilter}</strong>
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className={`p-4 border-t flex justify-end ${
              isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-100'
            }`}>
              <button
                type="button"
                onClick={() => setSelectedVisitorId(null)}
                className={`px-4 py-2 text-xs font-semibold rounded-xl transition-colors ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700' : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                Close Journey
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
