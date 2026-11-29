# PhotoMap

여행 사진으로 채워 가는 나만의 한반도 지도입니다.

하얀 바탕에 남한의 시·군 단위 지도가 그려져 있고, 사진을 올리면서 지역을 고르면 그 지역이 지역 모양대로 사진으로 채워집니다. 다녀온 곳이 늘어날수록 지도가 사진으로 채워집니다.

## 실행하기

### 바탕화면 아이콘으로 실행 (평소 사용)

바탕화면의 **PhotoMap** 아이콘을 더블클릭하면 됩니다.

- 작은 검은 창이 최소화된 상태로 뜨고, 기본 브라우저에서 PhotoMap이 열립니다.
- 이미 실행 중일 때 다시 더블클릭하면 브라우저만 엽니다.
- **종료**: 작업 표시줄의 PhotoMap 창을 닫으면 종료됩니다.

아이콘이 없으면 PowerShell에서 아래를 실행하면 다시 만들어집니다.

```powershell
cd D:\git_repository\PhotoMap
powershell -ExecutionPolicy Bypass -File scripts\create-shortcut.ps1
```

프로젝트 폴더의 `start-photomap.cmd`를 더블클릭해도 같습니다.

### 명령어로 실행 (개발할 때)

```
cd /d D:\git_repository\PhotoMap
npm install
npm run dev
```

브라우저에서 http://localhost:5173 을 엽니다.

> **주소는 항상 `localhost:5173`이어야 합니다.** 사진은 브라우저에 주소별로 저장되기 때문에 포트가 바뀌면 저장한 사진이 보이지 않습니다. 그래서 5173 포트가 이미 쓰이고 있으면 다른 포트로 바꾸지 않고 실행을 멈추도록 설정했습니다.

처음 설치할 때는 [Node.js](https://nodejs.org/)(LTS)가 필요합니다.

## 사용법

| 하고 싶은 일 | 방법 |
|---|---|
| 사진 올리기 | 오른쪽 위 **사진 추가** → 사진 고르기 → 지역 검색(예: `군산`) 또는 시·도 → 시·군 선택 → **지도에 추가** |
| 특정 지역에 바로 올리기 | 지도의 빈 지역을 누르면 그 지역이 선택된 채로 사진 고르기가 열립니다 |
| 지역 사진 보기 | 사진으로 채워진 지역을 누르면 오른쪽에 그 지역 사진 목록이 열립니다 |
| 대표 사진 바꾸기 | 사진 목록에서 사진을 눌러 크게 본 뒤 **대표 사진으로 지정** |
| 사진 삭제 | 사진을 크게 본 상태에서 **삭제** |
| 확대·이동 | 마우스 휠로 확대·축소, 끌어서 이동, 오른쪽 아래 **전체** 버튼으로 처음 화면 |

- 한 번에 사진 한 장씩 올립니다.
- 한 지역에 사진이 여러 장이면 지도에는 대표 사진 한 장이 보입니다. 첫 사진이 대표 사진이 됩니다.
- 다음 사진을 올릴 때는 직전에 고른 지역이 미리 선택되어 있습니다.

## 사진은 어디에 저장되나요

- 사진은 **이 PC의 이 브라우저 안에만** 저장됩니다(IndexedDB). 서버나 인터넷으로 보내지 않습니다.
- 다른 브라우저나 다른 PC에서는 보이지 않습니다.
- 브라우저의 "인터넷 사용 기록 삭제"에서 **쿠키 및 사이트 데이터**를 지우면 사진도 함께 지워집니다.
- 원본 사진과, 지도 표시용으로 줄인 사진(가장 긴 변 1600px)을 함께 저장합니다.

## 지역 구분 규칙

지도는 2026년 10월 1일 기준 행정구역을 쓰고, 여행 기록에 맞게 일부 지역을 묶었습니다. 지역은 모두 161개입니다.

| 구분 | 지도에서 |
|---|---|
| 특별시·광역시 (서울, 부산, 대구, 인천, 대전, 울산) | 시 전체가 한 칸. 소속 군도 포함합니다(예: 대구 = 구 + 달성군 + 군위군) |
| 광주 (데이터상 전남광주통합특별시 소속) | 동구·서구·남구·북구·광산구를 묶어 "광주" 한 칸 |
| 일반구가 있는 시 (수원, 성남, 고양, 용인, 전주, 창원 등) | 시 하나로 묶음 |
| 그 밖의 시·군 | 그대로 한 칸 |
| 북한 | 회색 윤곽만 표시. 사진을 올릴 수 없음 |

지역 구분을 바꾸면, 이미 저장된 사진은 앱을 열 때 새 지역으로 자동으로 옮겨집니다(예: 예전에 종로구로 저장한 사진 → 서울특별시).

## 지금 안 되는 것

- **아이폰 HEIC 사진**: PC 브라우저가 읽지 못해 올릴 수 없습니다. JPG나 PNG로 바꿔서 올려 주세요.
- **여러 장 한꺼번에 올리기**: 아직 지원하지 않습니다.
- **사진의 GPS 위치로 지역 자동 선택**: 아직 지원하지 않습니다. 지역은 직접 고릅니다.
- **백업·내보내기**: 아직 없습니다. 브라우저 데이터를 지우면 사진도 사라집니다.

## 앞으로의 계획

- 웹에서 충분히 써 본 뒤 괜찮으면 Android 앱으로 확장합니다(패키지 이름 예정: `com.wlckdwldn.photomap`).
- 위의 "지금 안 되는 것"을 필요한 순서대로 추가합니다.

## 개발 정보

### 기술

- TypeScript, React, Vite
- 지도는 SVG로 직접 그립니다(지도 API 없음, 비용 없음).
- 저장은 브라우저 IndexedDB를 씁니다.

### 폴더 구조

```
PhotoMap/
├─ start-photomap.cmd        더블클릭 실행 파일
├─ assets/photomap.ico       바탕화면 아이콘
├─ scripts/
│  ├─ build-regions.mjs      행정구역 데이터 생성
│  └─ create-shortcut.ps1    바탕화면 바로가기 생성
├─ src/
│  ├─ App.tsx                화면 전체와 상태 관리
│  ├─ components/
│  │  ├─ MapCanvas.tsx       지도(격자, 사진 채우기, 확대·이동)
│  │  ├─ AddPhotoDialog.tsx  사진 추가 창(지역 검색·선택)
│  │  └─ RegionPanel.tsx     지역 사진 목록, 크게 보기, 대표 지정, 삭제
│  ├─ data/
│  │  ├─ regions.json        생성된 지도 데이터 (직접 수정하지 않음)
│  │  └─ regions.ts          지도 데이터 읽기, 지역 검색
│  ├─ storage/db.ts          IndexedDB 저장, 예전 지역 코드 이전
│  ├─ image.ts               표시용 사진 만들기
│  └─ objectUrl.ts           사진 표시용 임시 URL 관리
└─ data-src/                 원본 경계 데이터 (git에 올리지 않음, 자동 다운로드)
```

### 명령어

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 실행 (http://localhost:5173) |
| `npm run build` | 타입 검사 후 배포용 빌드 (`dist/`) |
| `npm run lint` | 코드 검사 (oxlint) |
| `npm run build:regions` | `src/data/regions.json` 다시 만들기 |

### 지도 데이터 다시 만들기

`npm run build:regions`가 하는 일:

1. 원본 데이터를 `data-src/`에 내려받습니다(처음 한 번, 약 60MB).
2. 행정동 경계를 위의 "지역 구분 규칙"대로 묶어 지역 칸을 만들고, 모양을 단순하게 다듬습니다.
3. 시·도 경계선을 만듭니다.
4. 북한 윤곽을 만듭니다. 휴전선 부근은 남한 경계선에 정확히 맞닿도록 틈을 채웁니다.
5. 화면 좌표로 변환해 `src/data/regions.json`에 저장합니다. 예전 지역 코드가 새 지역 코드로 어떻게 바뀌는지도 함께 기록합니다.

지역 묶는 규칙은 `scripts/build-regions.mjs` 위쪽의 `WHOLE_CITY_SIDOS`, `GWANGJU`, `DISTRICT_OF_CITY`에서 바꿉니다.

## 데이터 출처

- **남한 행정구역 경계**: 본 데이터는 통계청 통계지리정보서비스(SGIS, https://sgis.kostat.go.kr)에서 공공누리 제1유형으로 개방한 행정동 경계를 가공한 것이며(가공: vuski/admdongkor, https://github.com/vuski/admdongkor), CC BY 4.0으로 배포됩니다. PhotoMap은 이를 시·군 단위로 다시 묶고 단순화했습니다.
- **북한 윤곽**: [Natural Earth](https://www.naturalearthdata.com/) 1:10m 국가 경계(퍼블릭 도메인).

## 카카오 로그인과 여러 기기 동기화

카카오 로그인과 사진 동기화는 Supabase를 사용합니다. 설정하지 않으면 기존처럼 브라우저 IndexedDB에만 저장되고, 설정하면 로그인한 사용자의 사진을 Supabase에 저장합니다.

1. Supabase 프로젝트를 만든 뒤 `supabase/schema.sql`을 SQL Editor에서 실행합니다.
2. Supabase Authentication에서 `custom:kakao` OAuth provider를 만들고, Kakao Developers의 REST API 키와 Client Secret을 입력합니다. 기본 Kakao provider는 `account_email`을 요청하므로 사용하지 않습니다.
3. Supabase Auth URL Configuration의 Redirect URL에 `https://jichangjung.github.io/PhotoMap/`를 추가합니다.
4. Kakao Developers의 Kakao Login Redirect URI에는 Supabase가 보여 주는 callback 주소(`https://<project-ref>.supabase.co/auth/v1/callback`)를 등록합니다.
5. GitHub 저장소의 Settings → Secrets and variables → Actions → Variables에 다음 두 값을 추가합니다.
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

로컬에서 확인할 때는 `.env.example`을 `.env.local`로 복사해 두 값을 입력합니다. Client Secret은 저장소나 프론트엔드 환경변수에 넣지 않고 Supabase 대시보드에만 입력해야 합니다.

Custom OAuth provider 값은 다음과 같습니다.

- Identifier: `custom:kakao`
- Provider type: OAuth 2.0 (Manual configuration)
- Authorization URL: `https://kauth.kakao.com/oauth/authorize`
- Token URL: `https://kauth.kakao.com/oauth/token`
- Userinfo URL: `https://kapi.kakao.com/v2/user/me`
- Scopes: `profile_nickname profile_image`
- Email optional: 켜기
- Attribute mapping: `sub` → `id`, `name` → `properties.nickname`, `picture` → `properties.profile_image`
