# PhotoMap 작업 기록

최종 기록일: 2026-11-29

## 완료한 작업

- PhotoMap 지도 화면 UI를 전면 정리했습니다.
  - 짙은 녹색 헤더, 아이보리 지도 배경, 여행 안내 카드, 반응형 레이아웃을 적용했습니다.
  - 모바일 화면에서 사진 추가 패널이 하단 시트 형태로 보이도록 구성했습니다.
- GitHub Pages 배포를 구성했습니다.
  - 주소: https://jichangjung.github.io/PhotoMap/
  - GitHub Actions workflow: `.github/workflows/deploy.yml`
  - Vite base 경로 `/PhotoMap/` 적용
- Supabase 연동 기반을 추가했습니다.
  - `src/supabase.ts`
  - `src/storage/cloud.ts`
  - `supabase/schema.sql`
  - 사진 및 지역 대표 사진을 사용자별로 저장하는 RLS 정책과 private Storage bucket 구조를 추가했습니다.
- Kakao 로그인 연동을 추가했습니다.
  - 현재 코드의 provider 식별자: `custom:kakao`
  - Supabase Custom OIDC Provider 방식 사용
  - 로그인 후 사용자별 클라우드 사진을 불러오고, 기존 로컬 사진을 최초 로그인 시 클라우드로 옮기도록 구성했습니다.
- GitHub Actions 빌드 환경변수를 연결했습니다.
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- Kakao Developers와 Supabase에서 다음 설정을 진행했습니다.
  - Kakao 앱 `PhotoMap` 생성
  - Kakao Login 활성화
  - OpenID Connect 활성화
  - REST API Key 및 Client Secret 생성
  - Supabase Custom Provider 생성 시 `kakao`, `Kakao`, Auto-discovery(OIDC), Issuer URL `https://kauth.kakao.com` 사용
  - Kakao Redirect URI에 Supabase Callback URL 등록
  - Supabase URL Configuration에 GitHub Pages 주소 등록

## 현재 상태

- GitHub Pages 사이트가 열립니다.
- 배포 사이트에 `카카오로 로그인` 버튼이 표시되는 것을 확인했습니다.
- 로그인 테스트 직전까지 완료했습니다.
- 마지막 배포 코드 커밋: `579d06c` (`Use email-free Kakao custom OAuth provider`)

## 다음 작업

1. 배포 사이트에서 `카카오로 로그인` 클릭
2. Kakao 동의 후 PhotoMap으로 돌아오는지 확인
3. 헤더에 사용자 이름과 `로그아웃`이 표시되는지 확인
4. 사진을 추가한 뒤 새 브라우저/기기에서 같은 계정으로 사진이 보이는지 확인
5. 문제가 있으면 오류 화면과 주소창을 함께 기록

## 주의사항

- REST API Key와 Publishable key는 코드에 사용할 수 있지만, Kakao Client Secret과 Supabase Secret key는 외부에 공유하지 않습니다.
- OAuth 로그인 후 주소창에 `access_token`이 보이는 화면은 캡처하거나 공유하지 않습니다.
- 로컬 개발 주소와 배포 주소는 다릅니다. 배포 테스트는 반드시 `https://jichangjung.github.io/PhotoMap/`에서 시작합니다.
