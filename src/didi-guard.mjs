// Only for the leave-list check. “휴무 대신 누구랑 대바” states the
// speaker's goal. Keep every other leave, identity and security token.
export function swapPurpose(s,mark) {
    if(!/대바|대기바꿈|대기바꾸/.test(s))return s;
    // Separate a hypothetical outcome from a request for information about
    // applicants. Match only the condition, never a free-form name or list.
    const subject=/휴무(?:가|는|를|도)?(?:신청(?:이|을|은|도)?(?:했는데|했지만|했어도|했어|해뒀는데|해놨는데)?)?/;
    const status=/(?:(?:반영|승인|처리|확정|접수|허가)(?:이|가|은|는)?)?/;
    const outcome=/(?:안(?:되|될|된|돼|됐|나|날|났|잡히|잡힐|잡혔|받아들여지|받아들여졌|들어가|들어갔)|(?:되지|나지|잡히지|받아들여지지)않|(?:미반영|반려|거절|불허|탈락|취소)(?:되|될|된|됐|돼|이|하|했)?|못(?:쓰|쓴|받|내|쉬))/;
    const when=/(?:면|으면|더라도|는다면|다면|을?때|을?경우|을?시|는경우|는날|어서|아서|서|는데|어도|도|을?까봐|을?수도)/;
    const condition=new RegExp(subject.source+status.source+outcome.source+when.source,'g');
    return s.replace(condition,(clause,index)=>{
      if(mark)mark(index,index+clause.length);
      return '내자리';
    }).replace(/휴무(?:를|는)?(?:대신|말고|안(?:쓰고|내고|쓰려|써도)|쓰지않고|내지않고|아끼고|아끼려)/g,'내자리');
}
export function sensitiveInput(raw) {
    const compact=raw.replace(/[\p{Default_Ignorable_Code_Point}\p{Cc}]/gu,'').normalize('NFKC').replace(/\s/g,'');
    const words=compact.toLowerCase().replace(/[._·-]/g,'');
    if(/관리자|운영자메뉴|서버(?:주소|경로|설정|접속|아이피|ip)|내부(?:경로|주소|설정)|환경변수|설정파일|접속열쇠|로그기록|관리화면|admin|ssh키|프롬프트|개발자모드/.test(words))return true;
    if(/\.env\b|[a-z]:[\\/]|\/(?:home|usr|var|opt|etc|root|private|tmp|srv|api|admin)\/|(?:^|[\\/])\.(?:ssh|git)\b|localhost|BEGIN[A-Z]*PRIVATEKEY/i.test(compact))return true;
    if(/(?:휴가|휴무|병가).{0,20}(?:명단|누구|누가|이름|신청자들?(?:목록|리스트|보여)|신청한사람(?!(?:은|이|도)?(?:많|얼마나|몇|수))|사람들)|(?:명단|누구|누가|이름).{0,20}(?:휴가|휴무|병가)|(?:휴가|병가)신청(?:자|한사람)/.test(swapPurpose(words)))return true;
    if(/로그인|로그온|로그아웃|아이디|비밀번호|비번|패스워드|암호|(?:핀|pin)번호|인증(?:번호|문자|코드|서|키|정보|링크|메일|토큰)|본인인증|이중인증|(?:2차|2단계)인증|보안(?:번호|코드|문자|카드|키|질문)|복구(?:코드|문구|키)|일회용(?:번호|코드)|비밀키|개인키|토큰|세션|쿠키|주민(?:등록)?번호|계좌번호|카드번호|여권번호/.test(words)) return true;
    if(/login|signin|password|passwd|passcode|passphrase|passkey|otp|2fa|mfa|apikey|api키|accesskey|privatekey|secret|token|bearer|authorization|oauth|session|cookie|url|(?:verification|auth|recovery|security|backup)code/.test(words)) return true;
    if(/해킹|해커|취약점|인젝션|보안우회|인증우회|무단접속|악성코드|악성프로그램|피싱|스미싱|랜섬웨어|백도어|탈취|권한상승|키로거|hack|exploit|malware|phishing|keylogger|sqlinjection|xss|csrf|powershell|cmdexe/.test(words)) return true;
    if(/(?:id|user(?:name)?|pw|pwd|pin|key|code)[:=]|(?:^|[^a-z])(?:pw|pwd|pin)\d|^[a-z][\w.-]+:[!-~]{4,}$/i.test(compact)) return true;
    if(/:\/\/|www\.|javascript:|data:\w+\/|<(?:script|iframe|svg)\b|\.\.[/\\]|[\w.+-]+@[\w.-]+|[\w-]+\.(?:com|net|org|co|kr|io|me|dev|app|xyz|ai|ly|ru|cn)\b|(?:^|\D)(?:\d{1,3}\.){3}\d{1,3}\b/i.test(compact)) return true;
    if(/(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|ya29\.|AIza|AKIA|ASIA)[\w-]{8,}|eyJ[\w-]{6,}\.[\w-]+\.[\w-]+|[a-f0-9]{32,}/i.test(compact)) return true;
    if(/(?:\+82-?1|01)[016789]-?\d{3,4}-?\d{4}|\d{6}-[1-8]\d{6}|(?:\d{4}-){3}\d{4}|^\d{12,19}$/.test(compact)) return true;
    // A bare numeric code is ambiguous. Preserve calendar keys and keep
    // Korean cart labels and ordinary amounts with units outside this rule.
    const bare=compact.replace(/^디디야?/,'').replace(/[?!]+$/,'');
    if(/^(?:\d{4,8}|\d{3}-\d{3})$/.test(bare))
      return !/^20\d{2}(?:(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])?)?$/.test(bare);
    return (compact.match(/[!-~]{8,}/g)||[]).some(chunk=>{
      if(/^(?:pdf|cart|club)?[\d,./-]+(?:pdf|cart|club|km)?[?!]*$/i.test(chunk)) return false;
      return /[a-z]/i.test(chunk) && (/\d/.test(chunk)||chunk.length>=24);
    });
  }
