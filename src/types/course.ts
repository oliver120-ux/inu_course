export interface Course {
  순번: number;
  이수구분: string;
  이수영역?: string;
  학수번호?: string;
  교과목명: string;
  '교과목명(영문)'?: string;
  담당교수?: string;
  강의실?: string;
  '시간표(교시)'?: string;
  '시간표(시간)'?: string;
  교시유형?: string;
  수강가격?: number;
  단가?: number;
  학점?: number;
  시수?: number;
  이론?: number;
  실습?: number;
  정원?: number;
  수업구분?: string;
  수업유형?: string;
  성적평가?: string;
  원어강의?: string;
}
