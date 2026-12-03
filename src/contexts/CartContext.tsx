'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Course } from '@/types/course';
import { useAuth } from '@/contexts/AuthContext';
import { createClient } from '@/lib/supabase/client';

export interface CartItem {
  id: string; // carts.id (uuid)
  user_id: string;
  course_id: number;
  created_at: string;
  course: Course;
}

interface CartContextType {
  cartItems: CartItem[];
  cartCount: number;
  totalCredits: number;
  totalPrice: number;
  loading: boolean;
  actionLoadingCourseIds: number[];
  addToCart: (course: Course) => Promise<boolean>;
  removeFromCart: (courseId: number) => Promise<boolean>;
  toggleCart: (course: Course) => Promise<boolean>;
  clearCart: () => Promise<boolean>;
  isInCart: (courseId: number) => boolean;
  refreshCart: () => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [actionLoadingCourseIds, setActionLoadingCourseIds] = useState<number[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastTimer, setToastTimer] = useState<NodeJS.Timeout | null>(null);

  const supabase = createClient();

  // 토스트 메시지 출력 헬퍼
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimer) clearTimeout(toastTimer);
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 2800);
    setToastTimer(timer);
  }, [toastTimer]);

  // 장바구니 목록 불러오기 (로그인 시 courses 조인)
  const refreshCart = useCallback(async () => {
    if (!user) {
      setCartItems([]);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('carts')
        .select(`
          id,
          user_id,
          course_id,
          created_at,
          course:courses (*)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Failed to fetch carts from supabase:', error);
        return;
      }

      if (data) {
        // course가 배열 또는 객체 형태로 올 수 있으므로 정규화
        const formatted: CartItem[] = data.map((item: any) => ({
          id: item.id,
          user_id: item.user_id,
          course_id: item.course_id,
          created_at: item.created_at,
          course: Array.isArray(item.course) ? item.course[0] : item.course,
        })).filter((item) => !!item.course);

        setCartItems(formatted);
      }
    } catch (err) {
      console.error('Error refreshing cart:', err);
    } finally {
      setLoading(false);
    }
  }, [user, supabase]);

  // user 변경(로그인/로그아웃) 시 장바구니 동기화
  useEffect(() => {
    if (user) {
      refreshCart();
    } else {
      setCartItems([]);
    }
  }, [user, refreshCart]);

  // 과목이 담겨 있는지 확인
  const isInCart = useCallback(
    (courseId: number): boolean => {
      return cartItems.some((item) => item.course_id === courseId || item.course?.순번 === courseId);
    },
    [cartItems]
  );

  // 장바구니 담기
  const addToCart = async (course: Course): Promise<boolean> => {
    if (!user) return false;
    const courseId = course.순번;
    if (isInCart(courseId)) return true;

    try {
      setActionLoadingCourseIds((prev) => [...prev, courseId]);
      const { data, error } = await supabase
        .from('carts')
        .insert({
          user_id: user.id,
          course_id: courseId,
        })
        .select('id, user_id, course_id, created_at')
        .single();

      if (error) {
        console.error('Failed to add to cart:', error);
        showToast(`'${course.교과목명}' 담기에 실패했습니다.`);
        return false;
      }

      if (data) {
        const newItem: CartItem = {
          id: data.id,
          user_id: data.user_id,
          course_id: data.course_id,
          created_at: data.created_at,
          course,
        };
        setCartItems((prev) => [newItem, ...prev]);
        showToast(`'${course.교과목명}' 강좌를 장바구니에 담았습니다.`);
        return true;
      }
      return false;
    } catch (err) {
      console.error('Unexpected error adding to cart:', err);
      return false;
    } finally {
      setActionLoadingCourseIds((prev) => prev.filter((id) => id !== courseId));
    }
  };

  // 장바구니에서 빼기
  const removeFromCart = async (courseId: number): Promise<boolean> => {
    if (!user) return false;

    const target = cartItems.find((item) => item.course_id === courseId || item.course?.순번 === courseId);
    const courseName = target?.course?.교과목명 || '선택한 강좌';

    try {
      setActionLoadingCourseIds((prev) => [...prev, courseId]);
      const { error } = await supabase
        .from('carts')
        .delete()
        .eq('user_id', user.id)
        .eq('course_id', courseId);

      if (error) {
        console.error('Failed to remove from cart:', error);
        showToast(`'${courseName}' 삭제에 실패했습니다.`);
        return false;
      }

      setCartItems((prev) => prev.filter((item) => item.course_id !== courseId && item.course?.순번 !== courseId));
      showToast(`'${courseName}' 강좌를 장바구니에서 뺐습니다.`);
      return true;
    } catch (err) {
      console.error('Unexpected error removing from cart:', err);
      return false;
    } finally {
      setActionLoadingCourseIds((prev) => prev.filter((id) => id !== courseId));
    }
  };

  // 담기 / 빼기 토글
  const toggleCart = async (course: Course): Promise<boolean> => {
    if (isInCart(course.순번)) {
      return await removeFromCart(course.순번);
    } else {
      return await addToCart(course);
    }
  };

  // 장바구니 전체 비우기
  const clearCart = async (): Promise<boolean> => {
    if (!user) return false;

    try {
      setLoading(true);
      const { error } = await supabase
        .from('carts')
        .delete()
        .eq('user_id', user.id);

      if (error) {
        console.error('Failed to clear cart:', error);
        showToast('장바구니 비우기에 실패했습니다.');
        return false;
      }

      setCartItems([]);
      showToast('장바구니를 모두 비웠습니다.');
      return true;
    } catch (err) {
      console.error('Unexpected error clearing cart:', err);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // 계산 메트릭
  const cartCount = cartItems.length;

  const totalCredits = cartItems.reduce((sum, item) => {
    const cred = item.course?.학점;
    const num = typeof cred === 'number' ? cred : parseFloat(String(cred)) || 0;
    return sum + num;
  }, 0);

  const totalPrice = cartItems.reduce((sum, item) => {
    const price = item.course?.수강가격;
    const num = typeof price === 'number' ? price : parseInt(String(price || 0).replace(/[^0-9]/g, ''), 10) || 0;
    return sum + num;
  }, 0);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount,
        totalCredits,
        totalPrice,
        loading,
        actionLoadingCourseIds,
        addToCart,
        removeFromCart,
        toggleCart,
        clearCart,
        isInCart,
        refreshCart,
        toastMessage,
        showToast,
      }}
    >
      {children}

      {/* 화면 하단 플로팅 토스트 메시지 UI */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-zinc-900/95 text-white text-xs font-semibold shadow-2xl backdrop-blur-md border border-zinc-700/60 max-w-sm sm:max-w-md text-center">
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
