
// 모든 근거 보기 버튼 선택
const buttons = document.querySelectorAll(".evidence-btn");

// 각 버튼에 클릭 이벤트 등록
buttons.forEach((button) => {
    button.addEventListener("click", () => {
        const targetId = button.getAttribute("aria-controls");
        const evidence = document.getElementById(targetId);

        const isExpanded =
            button.getAttribute("aria-expanded") === "true";

        // 근거 펼치기 및 접기
        button.setAttribute("aria-expanded", String(!isExpanded));
        evidence.hidden = isExpanded;

        // 버튼 문구 변경
        button.textContent = isExpanded
            ? "근거 보기"
            : "근거 닫기";
    });
});
