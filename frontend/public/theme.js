// Sets the theme before the first paint: saved choice, else the OS setting.
(function () {
  var root = document.documentElement;
  var os = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)");
  var choice = null;
  try {
    choice = localStorage.getItem("theme");
  } catch (e) {}
  if (choice !== "light" && choice !== "dark") choice = null;

  function apply() {
    var theme = choice || (os && os.matches ? "light" : "dark");
    root.dataset.theme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "light" ? "#f7f5f0" : "#0b0f16";
    window.dispatchEvent(new Event("themechange"));
  }

  window.setTheme = function (theme) {
    choice = theme;
    try {
      localStorage.setItem("theme", theme);
    } catch (e) {}
    apply();
  };

  apply();
  if (os && os.addEventListener) os.addEventListener("change", apply);
})();
