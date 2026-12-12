import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export function useAuth() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (user) => {
    if (!user) {
      setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, role')
      .eq('id', user.id)
      .single();

    if (error) {
      console.error('프로필 조회 오류:', error.message);
      setProfile(null);
      return null;
    }

    setProfile(data);
    return data;
  }, []);

  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      setLoading(true);
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!isMounted) return;

      setSession(currentSession);
      if (currentSession?.user) {
        await fetchProfile(currentSession.user);
      }
      if (isMounted) setLoading(false);
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!isMounted) return;
        setSession(nextSession);
        if (nextSession?.user) {
          await fetchProfile(nextSession.user);
        } else {
          setProfile(null);
        }
        setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  // 게스트용: Google OAuth 로그인
  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) throw error;
  };

  // 관리자용: 이메일 + 비밀번호 로그인
  const signInAdminWithEmail = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;

    const loadedProfile = await fetchProfile(data.user);
    if (loadedProfile?.role !== 'admin') {
      await supabase.auth.signOut();
      throw new Error('관리자 권한이 없는 계정입니다.');
    }

    return loadedProfile;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setProfile(null);
  };

  const user = session?.user ?? null;
  const role = profile?.role ?? 'guest';
  const isAdmin = Boolean(user) && role === 'admin';

  return {
    session,
    user,
    profile,
    role,
    isAdmin,
    loading,
    signInWithGoogle,
    signInAdminWithEmail,
    signOut,
  };
}