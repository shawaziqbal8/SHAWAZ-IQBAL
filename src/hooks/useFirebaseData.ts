import { useEffect, useState } from 'react';
import { collection, onSnapshot, setDoc, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Team, Match, NotificationItem, TournamentStats } from '../types';
import { INITIAL_STATS } from '../data';

const cleanUndefined = <T extends Record<string, any>>(obj: T): Partial<T> => {
  return Object.fromEntries(Object.entries(obj).filter(([_, v]) => v !== undefined)) as Partial<T>;
};

export function useFirebaseData() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [stats, setStats] = useState<TournamentStats>(INITIAL_STATS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let unsubs: (() => void)[] = [];

    unsubs.push(onSnapshot(collection(db, 'teams'), (snapshot) => {
      const data: Team[] = [];
      snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() } as Team));
      setTeams(data);
    }, (error) => {
      console.error("Firestore Teams snapshot error:", error);
    }));

    unsubs.push(onSnapshot(collection(db, 'matches'), (snapshot) => {
      const data: Match[] = [];
      snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() } as Match));
      setMatches(data);
    }, (error) => {
      console.error("Firestore Matches snapshot error:", error);
    }));

    unsubs.push(onSnapshot(collection(db, 'notifications'), (snapshot) => {
      const data: NotificationItem[] = [];
      snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() } as NotificationItem));
      // Sort by timestamp or natural desc order
      data.sort((a,b) => b.id.localeCompare(a.id)); 
      setNotifications(data);
    }, (error) => {
      console.error("Firestore Notifications snapshot error:", error);
    }));

    unsubs.push(onSnapshot(doc(db, 'stats', 'global'), (docSnap) => {
      if (docSnap.exists()) {
        setStats(docSnap.data() as TournamentStats);
      } else {
        setDoc(doc(db, 'stats', 'global'), INITIAL_STATS).catch(console.error);
      }
      setIsLoaded(true);
    }, (error) => {
      console.error("Firestore Stats snapshot error:", error);
      setIsLoaded(true);
    }));

    return () => unsubs.forEach(u => u());
  }, []);

  const updateStats = async (newStats: TournamentStats) => {
    const cleanStats = cleanUndefined(newStats);
    try {
      await updateDoc(doc(db, 'stats', 'global'), { ...cleanStats });
    } catch (e: any) {
      if (e.code === 'not-found') {
        try {
          await setDoc(doc(db, 'stats', 'global'), { ...cleanStats });
        } catch (innerErr) {
          console.error("Failed to create stats record:", innerErr);
        }
      } else {
        console.error("Failed to update stats:", e);
      }
    }
  };

  const addTeam = async (team: Team) => {
    await setDoc(doc(db, 'teams', team.id), cleanUndefined(team));
  };
  const updateTeam = async (teamId: string, updates: Partial<Team>) => {
    await updateDoc(doc(db, 'teams', teamId), cleanUndefined(updates));
  };
  const removeTeam = async (teamId: string) => {
    await deleteDoc(doc(db, 'teams', teamId));
  };

  const addMatch = async (m: Match) => {
    await setDoc(doc(db, 'matches', m.id), cleanUndefined(m));
  };
  const updateMatch = async (matchId: string, updates: Partial<Match>) => {
    await updateDoc(doc(db, 'matches', matchId), cleanUndefined(updates));
  };

  const addNotification = async (n: NotificationItem) => {
    await setDoc(doc(db, 'notifications', n.id), cleanUndefined(n));
  };
  const clearNotifications = async () => {
    // since we cannot delete collection directly from client, we ignore it or just keep them locally.
    // For simplicity, we might just not implement clear, or do a batch delete.
  };

  return { teams, matches, notifications, stats, isLoaded, addTeam, updateTeam, removeTeam, addMatch, updateMatch, addNotification, updateStats };
}
