const SUPABASE_URL = "https://swzfjmkdsyftyobrvxra.supabase.co"; // ←換成你的
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN3emZqbWtkc3lmdHlvYnJ2eHJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM3MDIwMTYsImV4cCI6MjA3OTI3ODAxNn0.O5r61UlgeptBbPksBvA7zbu8fhWBFFwCgFkci5GW7t0";           // ←換成你的

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const tabs = document.querySelectorAll('.tab');
const sections = document.querySelectorAll('.section');

tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        sections.forEach(s => s.classList.remove('active'));

        tab.classList.add('active');
        const targetId = tab.getAttribute('data-target');
        document.getElementById(targetId).classList.add('active');
    });
});

function parseNames(value) {
    const lines = value.split('\n')
    .map(s => s.trim())
    .filter(s => s.length > 0);
    const unique = Array.from(new Set(lines));
    if (unique.length !== lines.length) {
    return { error: '名單裡有重複名字，請確認後再試一次。' };
    }
    if (unique.length < 3) {
    return { error: '至少需要 3 個參加者。' };
    }
    return { names: unique };
}

function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function generateDerangement(names) {
    const n = names.length;
    let receivers = [];
    let tries = 0;
    const maxTries = 1000;

    do {
        tries++;
        receivers = shuffle(names);
        const hasSelf = names.some((name, idx) => name === receivers[idx]);
        if (!hasSelf) break;
    } while (tries < maxTries);

    if (tries === maxTries) {
        return null;
    }

    const map = {};
    names.forEach((name, idx) => {
        map[name] = receivers[idx];
    });
    return map;
}

function generateEventCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

const createEventBtn = document.getElementById('create-event-btn');
const hostNamesEl = document.getElementById('host-names');
const hostErrorEl = document.getElementById('host-error');
const hostSuccessEl = document.getElementById('host-success');
const eventCodeBox = document.getElementById('event-code-box');
const eventCodeEl = document.getElementById('event-code');

createEventBtn.addEventListener('click', async () => {
    hostErrorEl.textContent = "";
    hostSuccessEl.textContent = "";
    eventCodeBox.style.display = "none";

    const parsed = parseNames(hostNamesEl.value);
    if (parsed.error) {
        hostErrorEl.textContent = parsed.error;
        return;
    }
    const names = parsed.names;

    const map = generateDerangement(names);
    if (!map) {
        hostErrorEl.textContent = "抽籤過程發生異常，請再試一次。";
        return;
    }

    const eventCode = generateEventCode();

    createEventBtn.disabled = true;
    createEventBtn.textContent = "處理中...";

    const rows = names.map(name => ({
        event_code: eventCode,
        giver: name,
        receiver: map[name]
    }));

    const { error } = await supabase.from('draws').insert(rows);

    createEventBtn.disabled = false;
    createEventBtn.textContent = "建立活動並生成抽籤";

    if (error) {
    console.error(error);
    hostErrorEl.textContent = "儲存到伺服器時發生錯誤，請稍後再試。";
    return;
}

hostSuccessEl.textContent = "抽籤已完成並儲存成功！";
eventCodeEl.textContent = eventCode;
eventCodeBox.style.display = "block";
});

const checkResultBtn = document.getElementById('check-result-btn');
const participantCodeEl = document.getElementById('participant-code');
const participantNameEl = document.getElementById('participant-name');
const participantErrorEl = document.getElementById('participant-error');
const participantSuccessEl = document.getElementById('participant-success');
const participantOutputEl = document.getElementById('participant-output');

checkResultBtn.addEventListener('click', async () => {
    participantErrorEl.textContent = "";
    participantSuccessEl.textContent = "";
    participantOutputEl.style.display = "none";
    participantOutputEl.textContent = "";

    const code = participantCodeEl.value.trim().toUpperCase();
    const name = participantNameEl.value.trim();

    if (!code || code.length < 4) {
        participantErrorEl.textContent = "請輸入有效的活動代碼。";
        return;
    }
    if (!name) {
        participantErrorEl.textContent = "請輸入你的名字。";
        return;
    }

    checkResultBtn.disabled = true;
    checkResultBtn.textContent = "查詢中...";

    const { data, error } = await supabase
    .from('draws')
    .select('receiver')
    .eq('event_code', code)
    .eq('giver', name)
    .maybeSingle();

    checkResultBtn.disabled = false;
    checkResultBtn.textContent = "查看我抽到誰";

    if (error) {
        console.error(error);
        participantErrorEl.textContent = "查詢時發生錯誤，請稍後再試。";
        return;
    }

    if (!data) {
        participantErrorEl.textContent = "找不到對應的紀錄，請確認活動代碼和名字是否正確。";
        return;
    }

    const receiver = data.receiver;
    participantSuccessEl.textContent = "查詢成功！";
    participantOutputEl.style.display = "block";
    participantOutputEl.textContent =
    `🎁 你要送禮物給：『${receiver}』\n\n（如果怕忘記，可以自己截圖存起來）`;
});