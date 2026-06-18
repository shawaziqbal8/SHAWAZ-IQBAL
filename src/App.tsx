/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Team, Match, NotificationItem, TournamentStats } from "./types";
import { TOURNAMENT_DETAILS } from "./data";
import { useFirebaseData } from "./hooks/useFirebaseData";

import Banner from "./components/Banner";
import Leaderboard from "./components/Leaderboard";
import LiveBrackets from "./components/LiveBrackets";
import RegistrationForm from "./components/RegistrationForm";
import NotificationsCenter from "./components/NotificationsCenter";
import AdminPanel from "./components/AdminPanel";
import InfoModal from "./components/InfoModal";

import {
  Trophy,
  Activity,
  BadgePercent,
  Bell,
  Settings,
  Award,
  Users,
  Info,
  Flame,
  ShieldAlert,
  Award as MedalIcon,
  Sun,
  Moon,
} from "lucide-react";

export default function App() {
  const [activeTab, setActiveTab] = useState<
    "standings" | "live" | "register" | "comms" | "admin"
  >("standings");
  const [isLightMode, setIsLightMode] = useState(false);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);

  const {
    teams,
    matches,
    notifications,
    stats,
    isLoaded,
    addTeam,
    updateTeam,
    removeTeam,
    addMatch,
    updateMatch,
    addNotification,
    updateStats,
  } = useFirebaseData();

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-orange-500 font-bold text-sm">
        Loading Tournament Setup...
      </div>
    );
  }

  // Handle live score point updates and potential set switches
  const handleUpdateMatchScore = (
    matchId: string,
    teamAScore: number,
    teamBScore: number,
    setScores: { teamA: number; teamB: number }[],
    currentSetPoints: { teamA: number; teamB: number },
    status: "scheduled" | "live" | "completed",
    winnerId?: string,
  ) => {
    const match = matches.find((m) => m.id === matchId);
    if (!match) return;

    updateMatch(matchId, {
      teamAScore,
      teamBScore,
      setScores,
      currentSetPoints,
      status,
      winnerId,
    });

    if (status === "completed" && winnerId) {
      handleCompleteMatchRankings(
        match.teamAId,
        match.teamBId,
        winnerId,
        teamAScore,
        teamBScore,
      );
    }
  };

  // Re-calculate rankings points once match completes
  const handleCompleteMatchRankings = (
    teamAId: string,
    teamBId: string,
    winnerId: string,
    teamAScore: number,
    teamBScore: number,
  ) => {
    const teamA = teams.find((t) => t.id === teamAId);
    const teamB = teams.find((t) => t.id === teamBId);

    if (teamA) {
      const isWinner = winnerId === teamAId;
      updateTeam(teamA.id, {
        won: (teamA.won || 0) + (isWinner ? 1 : 0),
        lost: (teamA.lost || 0) + (!isWinner ? 1 : 0),
        setsWon: (teamA.setsWon || 0) + teamAScore,
        setsLost: (teamA.setsLost || 0) + teamBScore,
        points: (teamA.points || 0) + (isWinner ? 3 : 0),
      });
    }

    if (teamB) {
      const isWinner = winnerId === teamBId;
      updateTeam(teamB.id, {
        won: (teamB.won || 0) + (isWinner ? 1 : 0),
        lost: (teamB.lost || 0) + (!isWinner ? 1 : 0),
        setsWon: (teamB.setsWon || 0) + teamBScore,
        setsLost: (teamB.setsLost || 0) + teamAScore,
        points: (teamB.points || 0) + (isWinner ? 3 : 0),
      });
    }

    // Update overall metrics
    updateStats({
      ...stats,
      completedMatches: stats.completedMatches + 1,
      activeMatches: Math.max(0, stats.activeMatches - 1),
    });
  };

  // General administrator parameter override
  const handleUpdateMatchAll = (matchId: string, params: Partial<Match>) => {
    const match = matches.find((m) => m.id === matchId);
    if (!match) return;

    updateMatch(matchId, params);

    // Re-evaluate stats if match is toggled to live
    if (params.status === "live" && match.status !== "live") {
      updateStats({ ...stats, activeMatches: stats.activeMatches + 1 });
    }

    // If completed manually from admin pane
    if (
      params.status === "completed" &&
      match.status !== "completed" &&
      params.winnerId
    ) {
      const finalScoreA = params.teamAScore ?? match.teamAScore;
      const finalScoreB = params.teamBScore ?? match.teamBScore;
      handleCompleteMatchRankings(
        match.teamAId,
        match.teamBId,
        params.winnerId,
        finalScoreA,
        finalScoreB,
      );
    }
  };

  // Handle Team Payment Status verification checks
  const handleUpdateTeamPayment = (
    teamId: string,
    status: "paid" | "pending" | "unpaid",
  ) => {
    updateTeam(teamId, { paymentStatus: status });

    // Update financial raised totals
    if (status === "paid") {
      updateStats({
        ...stats,
        totalFundsRaised: stats.totalFundsRaised + TOURNAMENT_DETAILS.entryFee,
      });
    } else {
      updateStats({
        ...stats,
        totalFundsRaised: Math.max(
          0,
          stats.totalFundsRaised - TOURNAMENT_DETAILS.entryFee,
        ),
      });
    }
  };

  // Add Custom scheduler slot compiled
  const handleAddCustomMatch = (newMatch: Match) => {
    addMatch(newMatch);
  };

  // Register New Club from the step checkout wizard
  const handleRegisterTeam = (newTeam: Team) => {
    addTeam(newTeam);

    // Recalculate metrics
    updateStats({
      ...stats,
      totalTeams: stats.totalTeams + 1,
      // Total funds are only updated when verified by admin now!
    });
  };

  // Dynamic system-wide trigger for push & emails dispatcher alerts
  const handleTriggerNotification = (
    title: string,
    message: string,
    type: "push" | "email" = "push",
    recipient: string = "All Participants",
  ) => {
    const newItem: NotificationItem = {
      id: `n_dyn_${Date.now()}_${Math.floor(Math.random() * 100)}`,
      type,
      title,
      message,
      recipient,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      sent: true,
    };

    addNotification(newItem);
  };

  // Clear system alert log boards
  const handleClearLogs = () => {
    // Not supported securely from frontend in this demo
  };

  return (
    <div
      className={`min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-orange-600/30 selection:text-orange-200 ${isLightMode ? "light-theme" : ""}`}
      id="main-root-workspace"
    >
      {/* Top Universal Nav Header strip */}
      <header
        className="bg-slate-900/90 border-b border-slate-850 sticky top-0 z-50 backdrop-blur"
        id="navigation-header-bar"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo / Title */}
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-600 to-orange-500 shadow-md flex items-center justify-center text-white scale-105 font-bold">
                🏆
              </span>
              <div>
                <span className="font-extrabold text-sm md:text-base tracking-tight text-white uppercase block leading-none">
                  BISHAM VOLLEYBALL
                </span>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                  Official Pakistan Digital Hub
                </span>
              </div>
            </div>

            {/* Desktop Navigation Links */}
            <nav className="flex items-center gap-1">
              {[
                { id: "standings", label: "Standings", icon: Trophy },
                {
                  id: "live",
                  label: "Live Court",
                  icon: Activity,
                  badge: stats.activeMatches > 0,
                },
                { id: "register", label: "Register Team", icon: Award },
                { id: "comms", label: "Inbox & Alerts", icon: Bell },
                { id: "admin", label: "Admin Room", icon: Settings },
              ].map((tb) => {
                const Icon = tb.icon;
                const isActive = activeTab === tb.id;

                return (
                  <button
                    key={tb.id}
                    onClick={() => setActiveTab(tb.id as any)}
                    className={`relative py-2 px-3.5 rounded-lg font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${isActive ? "bg-orange-600/20 border border-orange-500/40 text-orange-400 shadow-inner" : "text-slate-400 hover:text-slate-100 hover:bg-slate-900"}`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? "text-orange-400" : "text-slate-500"}`}
                    />
                    <span className="hidden sm:inline-block">{tb.label}</span>
                    {tb.badge && (
                      <span className="w-2 h-2 rounded-full bg-red-500 block absolute top-1 right-1 animate-ping" />
                    )}
                  </button>
                );
              })}

              <div className="w-px h-6 bg-slate-800 mx-2" />
              <button
                onClick={() => setIsInfoModalOpen(true)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors cursor-pointer"
                title="Tournament Rules & Info"
              >
                <Info className="w-4 h-4" />
              </button>

              <button
                onClick={() => setIsLightMode(!isLightMode)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors cursor-pointer"
                title="Toggle High-Contrast Daylight Mode"
              >
                {isLightMode ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4" />
                )}
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* Info Modal Component */}
      <InfoModal
        isOpen={isInfoModalOpen}
        onClose={() => setIsInfoModalOpen(false)}
      />

      {/* Main Container workspace */}
      <main
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
        id="viewport-workspace-panel"
      >
        {/* Universal Tournament Banner component */}
        <Banner stats={stats} />

        {/* Global Advertisements Bar (up to 3) */}
        {stats.advertisements && stats.advertisements.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {stats.advertisements.map((ad, idx) => (
              <a
                key={ad.id}
                href={ad.linkUrl || "#"}
                target={ad.linkUrl ? "_blank" : undefined}
                rel="noreferrer"
                className={`relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 h-32 md:h-40 group hover:border-amber-500/50 transition-colors ${ad.linkUrl ? "cursor-pointer" : "cursor-default"}`}
              >
                {ad.imageUrl && ad.mediaType === "video" ? (
                  <video
                    src={ad.imageUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                  />
                ) : ad.imageUrl ? (
                  <img
                    src={ad.imageUrl}
                    alt={`Sponsor Ad ${idx + 1}`}
                    className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                  />
                ) : null}
                {/* Overlay for better text readability */}
                <div className="absolute top-2 left-2 bg-slate-950/80 backdrop-blur-sm border border-slate-800 px-2 py-0.5 rounded text-[8px] text-slate-400 font-bold uppercase tracking-widest shadow z-10 hidden group-hover:block">
                  Sponsored
                </div>
              </a>
            ))}
          </div>
        )}

        {/* Tab Switched Layout Content panels */}
        <div className="mt-4">
          {activeTab === "standings" && (
            <Leaderboard teams={teams} stats={stats} />
          )}

          {activeTab === "live" && (
            <LiveBrackets
              matches={matches}
              teams={teams}
              updateMatch={handleUpdateMatchAll}
              updateMatchScore={handleUpdateMatchScore}
              triggerPushNotification={(title, msg) =>
                handleTriggerNotification(title, msg, "push")
              }
            />
          )}

          {activeTab === "register" && (
            <RegistrationForm
              onRegisterTeam={handleRegisterTeam}
              triggerNotification={handleTriggerNotification}
            />
          )}

          {activeTab === "comms" && (
            <NotificationsCenter
              notifications={notifications}
              onClearLogs={handleClearLogs}
              onSendSimulationAlert={(title, msg, type) =>
                handleTriggerNotification(title, msg, type)
              }
            />
          )}

          {activeTab === "admin" && (
            <AdminPanel
              matches={matches}
              teams={teams}
              stats={stats}
              updateStats={updateStats}
              updateTeam={updateTeam}
              removeTeam={removeTeam}
              onUpdateMatchAll={handleUpdateMatchAll}
              onUpdateTeamPayment={handleUpdateTeamPayment}
              onAddCustomMatch={handleAddCustomMatch}
              onSendSimulationAlert={(title, msg, type, recipient) =>
                handleTriggerNotification(title, msg, type, recipient)
              }
            />
          )}
        </div>
      </main>

      {/* Footer Branding Strip */}
      <footer
        className="border-t border-slate-900 py-6 text-center text-xs text-slate-500 mt-16"
        id="digital-footer-branding"
      >
        <div className="max-w-7xl mx-auto px-4 space-y-2">
          <p className="font-semibold text-slate-400 flex items-center justify-center gap-1.5 leading-none">
            📍 Khursheed Khan Volleyball Ground, Taja Maira, Bisham, Shangla.
          </p>
          <p className="text-[10px] text-slate-500">
            © 2026 All Pakistan Open Volleyball Tournament. Maintained by Raham
            Iqbal Khan, Bakht Zeb & Hamid Anjum • Powered by Fawad Group of
            Companies (FGC).
          </p>
        </div>
      </footer>
    </div>
  );
}
