import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { Course } from '@/types/course';


export async function GET() {
  try {
    const supabase = createAdminClient();

    // 1. 기초교양 가져오기
    const { data: basicData, error: basicErr } = await supabase
      .from('courses')
      .select('*')
      .eq('이수구분', '기초교양');

    // 2. 핵심교양 가져오기
    const { data: coreData, error: coreErr } = await supabase
      .from('courses')
      .select('*')
      .eq('이수구분', '핵심교양');

    // 3. 심화교양 가져오기
    const { data: advData, error: advErr } = await supabase
      .from('courses')
      .select('*')
      .eq('이수구분', '심화교양');

    if (basicErr || coreErr || advErr) {
      console.error('Supabase query error:', basicErr || coreErr || advErr);
      return NextResponse.json({ error: 'DB Fetch failed' }, { status: 500 });
    }

    // Fisher-Yates 무작위 셔플 함수
    const shuffleAndPick = (arr: Course[] | null, count: number): Course[] => {
      const copy = [...(arr || [])];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.slice(0, count);
    };

    return NextResponse.json({
      basic: shuffleAndPick(basicData as Course[], 8),
      core: shuffleAndPick(coreData as Course[], 8),
      advanced: shuffleAndPick(advData as Course[], 8),
    });
  } catch (error: any) {
    console.error('Featured courses API error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
