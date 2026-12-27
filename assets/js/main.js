(function () {
    "use strict";

    var SPRITE_URL = "assets/icons/sprite.svg";
    var SVG_NS = "http://www.w3.org/2000/svg";

    function makeIcon(name) {
        var svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("class", "icon");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("focusable", "false");
        var use = document.createElementNS(SVG_NS, "use");
        use.setAttribute("href", SPRITE_URL + "#i-" + name);
        svg.appendChild(use);
        return svg;
    }

    var menuToggle = document.getElementById("menuToggle");
    var mainNav = document.getElementById("mainNav");
    var bviToggle = document.getElementById("bviToggle");
    var toTop = document.createElement("a");
    toTop.href = "#top";
    toTop.className = "to-top";
    toTop.title = "Наверх";
    toTop.setAttribute("aria-label", "Наверх");
    toTop.appendChild(makeIcon("arrow-up"));
    document.body.appendChild(toTop);

    // Мобильное меню
    if (menuToggle && mainNav) {
        menuToggle.addEventListener("click", function () {
            var open = mainNav.classList.toggle("is-open");
            menuToggle.setAttribute("aria-expanded", String(open));
        });

        mainNav.querySelectorAll("a").forEach(function (link) {
            link.addEventListener("click", function () {
                if (window.innerWidth <= 980) {
                    mainNav.classList.remove("is-open");
                    menuToggle.setAttribute("aria-expanded", "false");
                }
            });
        });
    }

    // Живые данные: дата, время и погода.
    // Инфраструктура Увынска физически находится в Долгопрудном, оттуда же метеоданные.
    var liveDate = document.getElementById("liveDate");
    var liveTime = document.getElementById("liveTime");
    var liveWeather = document.getElementById("liveWeather");
    var liveWeatherIcon = document.getElementById("liveWeatherIcon");
    var liveWeatherText = document.getElementById("liveWeatherText");

    if (liveDate || liveTime) {
        var dateFmt = new Intl.DateTimeFormat("ru-RU", {
            timeZone: "Europe/Moscow",
            day: "numeric",
            month: "long",
            year: "numeric",
        });
        var weekdayFmt = new Intl.DateTimeFormat("ru-RU", {
            timeZone: "Europe/Moscow",
            weekday: "short",
        });
        var timeFmt = new Intl.DateTimeFormat("ru-RU", {
            timeZone: "Europe/Moscow",
            hour: "2-digit",
            minute: "2-digit",
        });
        var updateClock = function () {
            var now = new Date();
            if (liveDate) {
                liveDate.textContent =
                    dateFmt.format(now).replace(/\s*г\.$/, "") + ", " + weekdayFmt.format(now);
            }
            if (liveTime) {
                liveTime.textContent = timeFmt.format(now);
            }
        };
        updateClock();
        setInterval(function () {
            if (!document.hidden) updateClock();
        }, 15000);
        document.addEventListener("visibilitychange", function () {
            if (!document.hidden) updateClock();
        });
    }

    function weatherFromCode(code) {
        if (code === 0) return { icon: "sun", label: "ясно" };
        if (code === 1) return { icon: "cloud-sun", label: "преимущественно ясно" };
        if (code === 2) return { icon: "cloud-sun", label: "переменная облачность" };
        if (code === 3) return { icon: "cloud", label: "пасмурно" };
        if (code === 45 || code === 48) return { icon: "smog", label: "туман" };
        if (code >= 51 && code <= 57) return { icon: "cloud-rain", label: "морось" };
        if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
            return { icon: "cloud-rain", label: "дождь" };
        }
        if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
            return { icon: "snowflake", label: "снег" };
        }
        if (code >= 95) return { icon: "cloud-bolt", label: "гроза" };
        return { icon: "cloud-sun", label: "переменная облачность" };
    }

    function renderWeather(current) {
        if (!liveWeather || !liveWeatherText) return;
        var info = weatherFromCode(current.weather_code);
        var temp = Math.round(current.temperature_2m);
        var feels = Math.round(current.apparent_temperature);
        var wind = Math.round(current.wind_speed_10m * 10) / 10;
        liveWeatherText.textContent = info.label + ", " + temp + "°C";
        if (liveWeatherIcon) {
            var iconUse = liveWeatherIcon.querySelector("use");
            if (iconUse) iconUse.setAttribute("href", SPRITE_URL + "#i-" + info.icon);
        }
        liveWeather.title =
            "Погода в Увынске (Долгопрудный): " +
            info.label +
            ", " +
            temp +
            "°C, ощущается как " +
            feels +
            "°C, ветер " +
            wind +
            " м/с";
    }

    if (liveWeather && liveWeatherText && window.fetch) {
        var weatherUrl =
            "https://api.open-meteo.com/v1/forecast" +
            "?latitude=55.9333&longitude=37.5083" +
            "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m" +
            "&wind_speed_unit=ms&timezone=Europe%2FMoscow";
        var hasCachedWeather = false;
        try {
            var cached = JSON.parse(localStorage.getItem("uvinsk-weather") || "null");
            if (cached && cached.current && Date.now() - cached.savedAt < 30 * 60 * 1000) {
                renderWeather(cached.current);
                hasCachedWeather = true;
            }
        } catch (e) {
            // localStorage недоступен
        }
        if (!hasCachedWeather) {
            var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
            var timer = controller
                ? setTimeout(function () {
                      controller.abort();
                  }, 8000)
                : null;
            fetch(weatherUrl, controller ? { signal: controller.signal } : {})
                .then(function (response) {
                    if (!response.ok) throw new Error("HTTP " + response.status);
                    return response.json();
                })
                .then(function (data) {
                    if (!data || !data.current) throw new Error("Нет данных о погоде");
                    renderWeather(data.current);
                    try {
                        localStorage.setItem(
                            "uvinsk-weather",
                            JSON.stringify({ savedAt: Date.now(), current: data.current })
                        );
                    } catch (e) {
                        // localStorage недоступен
                    }
                })
                .catch(function () {
                    liveWeatherText.textContent = "Погода: нет данных";
                })
                .finally(function () {
                    clearTimeout(timer);
                });
        }
    }

    // Фильтр ресурсов по вкладкам
    var tabs = document.querySelectorAll(".tab[data-filter]");
    var cards = document.querySelectorAll(".resource-card[data-category]");
    tabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
            var filter = tab.getAttribute("data-filter");
            tabs.forEach(function (t) {
                var active = t === tab;
                t.classList.toggle("is-active", active);
                t.setAttribute("aria-pressed", String(active));
            });
            cards.forEach(function (card) {
                var match = filter === "all" || card.getAttribute("data-category") === filter;
                card.hidden = !match;
            });
        });
    });

    // Версия для слабовидящих
    try {
        if (localStorage.getItem("uvinsk-bvi") === "1") {
            document.body.classList.add("bvi");
            if (bviToggle) {
                bviToggle.classList.add("is-active");
            }
        }
    } catch (e) {
        // localStorage недоступен
    }

    if (bviToggle) {
        bviToggle.addEventListener("click", function () {
            var active = document.body.classList.toggle("bvi");
            bviToggle.classList.toggle("is-active", active);
            try {
                localStorage.setItem("uvinsk-bvi", active ? "1" : "0");
            } catch (e) {
                // localStorage недоступен
            }
        });
    }

    // Кнопка «Наверх» и подсветка активного пункта меню
    var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav-link[href^='#']"));
    var sections = navLinks
        .map(function (link) {
            var id = link.getAttribute("href").slice(1);
            var el = document.getElementById(id);
            return el ? { link: link, el: el } : null;
        })
        .filter(Boolean);

    function onScroll() {
        toTop.classList.toggle("is-visible", window.pageYOffset > 350);

        var current = null;
        var offset = 160;
        sections.forEach(function (item) {
            if (item.el.getBoundingClientRect().top <= offset) {
                current = item.link;
            }
        });
        if (!current && sections.length) {
            current = sections[0].link;
        }
        navLinks.forEach(function (link) {
            link.classList.toggle("is-active", link === current);
        });
    }

    var scrollTicking = false;
    window.addEventListener(
        "scroll",
        function () {
            if (scrollTicking) return;
            scrollTicking = true;
            window.requestAnimationFrame(function () {
                scrollTicking = false;
                onScroll();
            });
        },
        { passive: true }
    );
    onScroll();

    // Поиск по сайту
    (function () {
        var form = document.getElementById("siteSearch");
        var input = document.getElementById("searchInput");
        var results = document.getElementById("searchResults");
        if (!form || !input || !results) return;

        var index = null;
        var activeIndex = -1;

        function norm(text) {
            return (text || "")
                .toLowerCase()
                .replace(/ё/g, "е")
                .replace(/\s+/g, " ")
                .trim();
        }

        function buildIndex() {
            index = [];
            function addEntry(type, title, text, href) {
                if (!title) return;
                var raw = (text || "").replace(/\s+/g, " ").trim();
                index.push({
                    type: type,
                    title: (title || "").replace(/\s+/g, " ").trim(),
                    href: href,
                    hay: norm((title || "") + " " + raw),
                    raw: raw,
                });
            }

            Array.prototype.forEach.call(
                document.querySelectorAll("main section[id]"),
                function (section) {
                    var heading = section.querySelector("h1, h2");
                    if (!heading) return;
                    addEntry("Раздел", heading.textContent, section.textContent, "#" + section.id);
                }
            );
            Array.prototype.forEach.call(
                document.querySelectorAll(".news-featured, .news-item"),
                function (item) {
                    var heading = item.querySelector("h3");
                    if (!heading) return;
                    var link = heading.querySelector("a");
                    addEntry(
                        "Новость",
                        heading.textContent,
                        item.textContent,
                        link ? link.href : "#news"
                    );
                }
            );
            Array.prototype.forEach.call(document.querySelectorAll(".doc-row"), function (row) {
                var heading = row.querySelector("h3");
                if (heading) {
                    addEntry("Документ", heading.textContent, row.textContent, "#documents");
                }
            });
            addEntry(
                "Документ",
                "Конституция интернет-государства Увынск",
                "основной закон конституция права свободы государственное устройство официальные символы",
                "assets/docs/konstituciya.pdf"
            );
            Array.prototype.forEach.call(
                document.querySelectorAll(".resource-card"),
                function (card) {
                    var heading = card.querySelector("h3");
                    var link = card.querySelector("a");
                    if (heading) {
                        addEntry(
                            "Ресурс",
                            heading.textContent,
                            card.textContent,
                            link ? link.getAttribute("href") : "#resources"
                        );
                    }
                }
            );
            Array.prototype.forEach.call(
                document.querySelectorAll(".person-card"),
                function (card) {
                    var heading = card.querySelector("h3");
                    if (heading) {
                        addEntry(
                            "Лица города",
                            heading.textContent,
                            card.textContent,
                            "#" + card.id
                        );
                    }
                }
            );
            [["poll", "Опрос граждан"], ["calendar", "Календарь приёма и событий"]].forEach(
                function (pair) {
                    var node = document.getElementById(pair[0]);
                    if (node) addEntry("Раздел", pair[1], node.textContent, "#" + pair[0]);
                }
            );
        }

        function setOpen(open) {
            results.hidden = !open;
            input.setAttribute("aria-expanded", String(open));
            if (!open) {
                activeIndex = -1;
                input.removeAttribute("aria-activedescendant");
            }
        }

        function setActiveResult(indexNumber) {
            var links = results.querySelectorAll(".search-result");
            if (!links.length) return;
            activeIndex = indexNumber;
            links.forEach(function (link, position) {
                var active = position === activeIndex;
                link.classList.toggle("is-active", active);
                link.setAttribute("aria-selected", String(active));
                if (active) {
                    input.setAttribute("aria-activedescendant", link.id);
                    link.scrollIntoView({ block: "nearest" });
                }
            });
        }

        function renderSearch(query) {
            var q = norm(query);
            if (q.length < 2) {
                results.innerHTML = "";
                setOpen(false);
                return;
            }
            if (!index) buildIndex();
            activeIndex = -1;
            input.removeAttribute("aria-activedescendant");
            var words = q.split(" ").filter(Boolean);
            var matches = index
                .map(function (item, position) {
                    return { item: item, position: position };
                })
                .filter(function (entry) {
                    return words.every(function (word) {
                        return entry.item.hay.indexOf(word) !== -1;
                    });
                })
                .sort(function (a, b) {
                    var aTitle = words.every(function (word) {
                        return norm(a.item.title).indexOf(word) !== -1;
                    })
                        ? 0
                        : 1;
                    var bTitle = words.every(function (word) {
                        return norm(b.item.title).indexOf(word) !== -1;
                    })
                        ? 0
                        : 1;
                    if (aTitle !== bTitle) return aTitle - bTitle;
                    return a.position - b.position;
                })
                .slice(0, 12)
                .map(function (entry) {
                    return entry.item;
                });

            results.innerHTML = "";
            if (!matches.length) {
                var empty = document.createElement("div");
                empty.className = "search-empty";
                empty.textContent = "По запросу «" + query.trim() + "» ничего не найдено.";
                results.appendChild(empty);
            } else {
                matches.forEach(function (item, position) {
                    var link = document.createElement("a");
                    link.className = "search-result";
                    link.id = "search-result-" + position;
                    link.href = item.href;
                    link.setAttribute("role", "option");
                    link.setAttribute("aria-selected", "false");

                    var type = document.createElement("span");
                    type.className = "search-result-type";
                    type.textContent = item.type;

                    var title = document.createElement("span");
                    title.className = "search-result-title";
                    title.textContent = item.title;

                    var snippet = document.createElement("span");
                    snippet.className = "search-result-snippet";
                    var pos = item.raw.toLowerCase().indexOf(words[0]);
                    var start = pos > 35 ? pos - 35 : 0;
                    var text = item.raw.slice(start, start + 110);
                    snippet.textContent = (start > 0 ? "…" : "") + text + (text.length < item.raw.length ? "…" : "");

                    link.appendChild(type);
                    link.appendChild(title);
                    link.appendChild(snippet);
                    results.appendChild(link);
                });
            }
            setOpen(true);
        }

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            renderSearch(input.value);
        });
        input.addEventListener("input", function () {
            renderSearch(input.value);
        });
        input.addEventListener("focus", function () {
            if (input.value.trim().length >= 2) renderSearch(input.value);
        });
        input.addEventListener("keydown", function (event) {
            if (results.hidden) return;
            var links = results.querySelectorAll(".search-result");
            if (!links.length) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                var next = event.key === "ArrowDown" ? activeIndex + 1 : activeIndex - 1;
                if (next < 0) next = links.length - 1;
                if (next >= links.length) next = 0;
                setActiveResult(next);
            } else if (event.key === "Enter" && activeIndex >= 0) {
                event.preventDefault();
                links[activeIndex].click();
            }
        });
        results.addEventListener("click", function (event) {
            if (event.target.closest(".search-result")) setOpen(false);
        });
        document.addEventListener("click", function (event) {
            if (!results.hidden && !form.contains(event.target)) setOpen(false);
        });
        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape" && !results.hidden) {
                setOpen(false);
                input.blur();
            }
        });
    })();

    // Рубрики и архив новостей, кнопки «Поделиться»
    (function () {
        var section = document.getElementById("news");
        if (!section) return;
        var catTabs = section.querySelectorAll(".tab[data-news-cat]");
        var archive = document.getElementById("newsArchive");
        var layout = section.querySelector(".news-layout");
        var emptyMsg = document.getElementById("newsEmpty");
        var articles = section.querySelectorAll(".news-featured, .news-item");
        var activeCat = "all";

        function applyNewsFilter() {
            var month = archive ? archive.value : "all";
            var visible = 0;
            articles.forEach(function (article) {
                var okCat =
                    activeCat === "all" || article.getAttribute("data-category") === activeCat;
                var okMonth = month === "all" || article.getAttribute("data-month") === month;
                var show = okCat && okMonth;
                article.hidden = !show;
                if (show) visible += 1;
            });
            var featured = section.querySelector(".news-featured");
            if (layout) {
                layout.classList.toggle("is-single", Boolean(featured && featured.hidden));
            }
            if (emptyMsg) emptyMsg.hidden = visible > 0;
        }

        catTabs.forEach(function (tab) {
            tab.addEventListener("click", function () {
                activeCat = tab.getAttribute("data-news-cat");
                catTabs.forEach(function (item) {
                    var active = item === tab;
                    item.classList.toggle("is-active", active);
                    item.setAttribute("aria-pressed", String(active));
                });
                applyNewsFilter();
            });
        });
        if (archive) archive.addEventListener("change", applyNewsFilter);

        articles.forEach(function (article) {
            var link = article.querySelector("h3 a");
            if (!link) return;
            var url = link.href;
            var title = link.textContent.replace(/\s+/g, " ").trim();
            var row = document.createElement("div");
            row.className = "share-row";
            var label = document.createElement("span");
            label.textContent = "Поделиться:";
            row.appendChild(label);
            var networks = [
                {
                    icon: "vk",
                    label: "ВКонтакте",
                    href:
                        "https://vk.com/share.php?url=" +
                        encodeURIComponent(url) +
                        "&title=" +
                        encodeURIComponent(title),
                },
                {
                    icon: "odnoklassniki",
                    label: "Одноклассники",
                    href:
                        "https://connect.ok.ru/offer?url=" +
                        encodeURIComponent(url) +
                        "&title=" +
                        encodeURIComponent(title),
                },
                {
                    icon: "telegram",
                    label: "Telegram",
                    href:
                        "https://t.me/share/url?url=" +
                        encodeURIComponent(url) +
                        "&text=" +
                        encodeURIComponent(title),
                },
            ];
            networks.forEach(function (network) {
                var linkEl = document.createElement("a");
                linkEl.href = network.href;
                linkEl.target = "_blank";
                linkEl.rel = "noopener noreferrer";
                linkEl.title = "Поделиться: " + network.label;
                linkEl.setAttribute("aria-label", "Поделиться: " + network.label);
                linkEl.appendChild(makeIcon(network.icon));
                row.appendChild(linkEl);
            });
            article.appendChild(row);
        });
    })();

    // Опрос граждан
    (function () {
        var form = document.getElementById("pollForm");
        var results = document.getElementById("pollResults");
        var toggle = document.getElementById("pollResultsToggle");
        var note = document.getElementById("pollNote");
        if (!form || !results) return;

        var options = [
            { value: "excellent", label: "Отлично", base: 142 },
            { value: "good", label: "Хорошо", base: 87 },
            { value: "satisfactory", label: "Удовлетворительно", base: 16 },
            { value: "hard", label: "Затрудняюсь ответить", base: 11 },
        ];
        var KEY = "uvinsk-poll-2026";
        var voted = null;
        try {
            voted = localStorage.getItem(KEY);
        } catch (e) {
            // localStorage недоступен
        }

        function renderResults(show) {
            var counts = options.map(function (option) {
                return { option: option, count: option.base + (voted === option.value ? 1 : 0) };
            });
            var total = counts.reduce(function (sum, item) {
                return sum + item.count;
            }, 0);
            results.innerHTML = "";
            counts.forEach(function (item) {
                var percent = total ? Math.round((item.count / total) * 1000) / 10 : 0;
                var wrap = document.createElement("div");
                wrap.className =
                    "poll-result" + (voted === item.option.value ? " is-voted" : "");
                var head = document.createElement("div");
                head.className = "poll-result-head";
                var name = document.createElement("span");
                name.textContent =
                    item.option.label + (voted === item.option.value ? " — ваш выбор" : "");
                var value = document.createElement("span");
                value.textContent =
                    percent.toFixed(1).replace(".", ",") + "% (" + item.count + ")";
                head.appendChild(name);
                head.appendChild(value);
                var bar = document.createElement("div");
                bar.className = "poll-result-bar";
                var fill = document.createElement("div");
                fill.className = "poll-result-fill";
                fill.style.width = percent + "%";
                bar.appendChild(fill);
                wrap.appendChild(head);
                wrap.appendChild(bar);
                results.appendChild(wrap);
            });
            var totalEl = document.createElement("div");
            totalEl.className = "poll-total";
            totalEl.textContent =
                "Всего голосов: " +
                total +
                " · Опрос проводится до 31 января 2027 года";
            results.appendChild(totalEl);
            results.hidden = !show;
            if (toggle) toggle.setAttribute("aria-expanded", String(Boolean(show)));
        }

        if (voted) {
            form.querySelectorAll("input[name='poll']").forEach(function (radio) {
                radio.disabled = true;
                if (radio.value === voted) radio.checked = true;
            });
            var votedBtn = form.querySelector("button[type='submit']");
            if (votedBtn) {
                votedBtn.textContent = "Вы уже проголосовали";
                votedBtn.disabled = true;
            }
            if (note) note.textContent = "Спасибо! Ваш голос учтён. Голосование анонимное.";
            renderResults(true);
        }

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            var checked = form.querySelector("input[name='poll']:checked");
            if (!checked) {
                if (note) {
                    note.textContent = "Выберите один из вариантов ответа.";
                    note.classList.add("is-error");
                }
                return;
            }
            voted = checked.value;
            try {
                localStorage.setItem(KEY, voted);
            } catch (e) {
                // localStorage недоступен
            }
            form.querySelectorAll("input[name='poll']").forEach(function (radio) {
                radio.disabled = true;
            });
            var submitBtn = form.querySelector("button[type='submit']");
            if (submitBtn) {
                submitBtn.textContent = "Голос учтён";
                submitBtn.disabled = true;
            }
            if (note) {
                note.textContent = "Спасибо! Ваш голос учтён. Голосование анонимное.";
                note.classList.remove("is-error");
            }
            renderResults(true);
        });

        if (toggle) {
            toggle.addEventListener("click", function () {
                renderResults(results.hidden);
            });
        }
    })();

    // Календарь приёма граждан и событий
    (function () {
        var grid = document.getElementById("calendarGrid");
        var list = document.getElementById("eventList");
        var label = document.getElementById("calendarMonthLabel");
        if (!grid || !list) return;

        var MONTHS = [
            "январь",
            "февраль",
            "март",
            "апрель",
            "май",
            "июнь",
            "июль",
            "август",
            "сентябрь",
            "октябрь",
            "ноябрь",
            "декабрь",
        ];
        var MONTHS_GEN = [
            "января",
            "февраля",
            "марта",
            "апреля",
            "мая",
            "июня",
            "июля",
            "августа",
            "сентября",
            "октября",
            "ноября",
            "декабря",
        ];
        var now = new Date();
        var year = now.getFullYear();
        var month = now.getMonth();
        var monthKey = year + "-" + String(month + 1).padStart(2, "0");

        function nthWeekday(weekday, nth) {
            var first = new Date(year, month, 1);
            var delta = (weekday - first.getDay() + 7) % 7;
            return 1 + delta + (nth - 1) * 7;
        }

        var events = [];
        function addEvent(day, title, place, time) {
            events.push({ day: day, title: title, place: place, time: time || "" });
        }

        addEvent(nthWeekday(2, 2), "Приём мэра города", "каб. 210, здание администрации", "14:00–17:00");
        addEvent(nthWeekday(2, 4), "Приём мэра города", "каб. 210, здание администрации", "14:00–17:00");
        addEvent(nthWeekday(4, 1), "Приём специалистов администрации", "каб. 102", "10:00–13:00");
        addEvent(nthWeekday(4, 3), "Приём специалистов администрации", "каб. 102", "10:00–13:00");

        var fixed = {
            "2026-12": [
                {
                    day: 21,
                    title: "Публичные слушания по проекту бюджета",
                    place: "актовый зал администрации",
                    time: "10:00",
                },
                {
                    day: 28,
                    title: "Итоговое заседание администрации города",
                    place: "каб. 301",
                    time: "15:00",
                },
                {
                    day: 31,
                    title: "Сокращённый рабочий день городских служб",
                    place: "администрация города",
                    time: "до 15:00",
                },
            ],
            "2027-01": [
                {
                    day: 8,
                    title: "Окончание новогодних праздников",
                    place: "городские службы — по обычному графику",
                    time: "с 09:00",
                },
            ],
        };
        if (fixed[monthKey]) {
            fixed[monthKey].forEach(function (ev) {
                events.push(ev);
            });
        }
        events.sort(function (a, b) {
            return a.day - b.day;
        });

        var eventDays = {};
        events.forEach(function (ev) {
            eventDays[ev.day] = true;
        });

        var head = document.createElement("div");
        head.className = "calendar-head";
        ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].forEach(function (dayName) {
            var cell = document.createElement("span");
            cell.textContent = dayName;
            head.appendChild(cell);
        });
        var days = document.createElement("div");
        days.className = "calendar-grid";
        var firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
        var totalDays = new Date(year, month + 1, 0).getDate();
        for (var i = 0; i < firstWeekday; i++) {
            var emptyCell = document.createElement("div");
            emptyCell.className = "calendar-day is-empty";
            days.appendChild(emptyCell);
        }
        for (var day = 1; day <= totalDays; day++) {
            var cell = document.createElement("div");
            var weekday = (firstWeekday + day - 1) % 7;
            cell.className =
                "calendar-day" +
                (weekday >= 5 ? " is-weekend" : "") +
                (eventDays[day] ? " has-event" : "") +
                (day === now.getDate() ? " is-today" : "");
            cell.textContent = day;
            if (eventDays[day]) {
                cell.title = events
                    .filter(function (ev) {
                        return ev.day === day;
                    })
                    .map(function (ev) {
                        return ev.title + (ev.time ? " (" + ev.time + ")" : "");
                    })
                    .join("; ");
            }
            days.appendChild(cell);
        }
        grid.appendChild(head);
        grid.appendChild(days);
        if (label) {
            label.textContent =
                MONTHS[month].charAt(0).toUpperCase() + MONTHS[month].slice(1) + " " + year;
        }

        events.forEach(function (ev) {
            var item = document.createElement("li");
            var date = document.createElement("span");
            date.className = "event-date";
            date.textContent = ev.day + " " + MONTHS_GEN[month];
            var title = document.createElement("span");
            title.className = "event-title";
            title.textContent = ev.title;
            var place = document.createElement("span");
            place.className = "event-place";
            place.textContent = [ev.time, ev.place].filter(Boolean).join(" · ");
            item.appendChild(date);
            item.appendChild(title);
            item.appendChild(place);
            list.appendChild(item);
        });
    })();

    // Фотогалерея, веб-камеры и просмотр изображений
    (function () {
        var triggers = Array.prototype.slice.call(document.querySelectorAll("[data-lightbox]"));
        var lightbox = document.getElementById("lightbox");
        var lightboxImg = document.getElementById("lightboxImg");
        var lightboxCaption = document.getElementById("lightboxCaption");
        if (!lightbox || !triggers.length || !lightboxImg) return;

        var current = -1;
        var previousFocus = null;

        function visibleTriggers() {
            return triggers.filter(function (trigger) {
                return trigger.offsetParent !== null;
            });
        }

        function showImage(index) {
            var list = visibleTriggers();
            if (!list.length) return;
            current = (index + list.length) % list.length;
            var trigger = list[current];
            lightboxImg.src = trigger.getAttribute("data-lightbox");
            var caption = trigger.getAttribute("data-caption") || "";
            lightboxImg.alt = caption;
            if (lightboxCaption) lightboxCaption.textContent = caption;
            lightbox.setAttribute(
                "aria-label",
                caption ? "Просмотр изображения: " + caption : "Просмотр изображения"
            );
        }

        function openLightbox(trigger) {
            var list = visibleTriggers();
            var index = list.indexOf(trigger);
            if (index < 0) {
                list = triggers.filter(function (item) {
                    return item === trigger;
                });
                index = 0;
            }
            previousFocus = document.activeElement;
            lightbox.hidden = false;
            document.body.classList.add("lightbox-open");
            showImage(index);
            var closeBtn = lightbox.querySelector(".lightbox-close");
            if (closeBtn) closeBtn.focus();
        }

        function closeLightbox() {
            lightbox.hidden = true;
            lightboxImg.removeAttribute("src");
            document.body.classList.remove("lightbox-open");
            if (previousFocus && previousFocus.focus) previousFocus.focus();
        }

        triggers.forEach(function (trigger) {
            trigger.addEventListener("click", function () {
                openLightbox(trigger);
            });
        });
        lightbox.querySelector(".lightbox-close").addEventListener("click", closeLightbox);
        lightbox.querySelector(".lightbox-prev").addEventListener("click", function () {
            showImage(current - 1);
        });
        lightbox.querySelector(".lightbox-next").addEventListener("click", function () {
            showImage(current + 1);
        });
        lightbox.addEventListener("click", function (event) {
            if (event.target === lightbox) closeLightbox();
        });
        document.addEventListener("keydown", function (event) {
            if (lightbox.hidden) return;
            if (event.key === "Escape") {
                closeLightbox();
            } else if (event.key === "ArrowLeft") {
                showImage(current - 1);
            } else if (event.key === "ArrowRight") {
                showImage(current + 1);
            } else if (event.key === "Tab") {
                var focusables = Array.prototype.slice.call(
                    lightbox.querySelectorAll("button")
                ).filter(function (button) {
                    return button.offsetParent !== null;
                });
                if (!focusables.length) return;
                event.preventDefault();
                var position = focusables.indexOf(document.activeElement);
                var nextPosition;
                if (position === -1) {
                    nextPosition = 0;
                } else if (event.shiftKey) {
                    nextPosition = position <= 0 ? focusables.length - 1 : position - 1;
                } else {
                    nextPosition = position === focusables.length - 1 ? 0 : position + 1;
                }
                focusables[nextPosition].focus();
            }
        });
    })();

    // Отметка времени веб-камер
    (function () {
        var times = document.querySelectorAll("[data-cam-time]");
        if (!times.length) return;
        var formatter = new Intl.DateTimeFormat("ru-RU", {
            timeZone: "Europe/Moscow",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
        });
        function updateCameraTimes(skipWhenHidden) {
            if (skipWhenHidden && document.hidden) return;
            var text = "Кадр от " + formatter.format(new Date()).replace(",", "") + " МСК";
            times.forEach(function (item) {
                item.textContent = text;
            });
        }
        updateCameraTimes(false);
        setInterval(function () {
            updateCameraTimes(true);
        }, 5000);
        document.addEventListener("visibilitychange", function () {
            if (!document.hidden) updateCameraTimes(false);
        });
    })();

    // Счётчик посещений
    (function () {
        var element = document.getElementById("visitCounter");
        if (!element) return;
        var KEY = "uvinsk-visits-v1";
        var now = new Date();
        var today =
            now.getFullYear() +
            "-" +
            String(now.getMonth() + 1).padStart(2, "0") +
            "-" +
            String(now.getDate()).padStart(2, "0");
        var state = { total: 58412, today: 127, date: today };
        try {
            var saved = JSON.parse(localStorage.getItem(KEY) || "null");
            if (
                saved &&
                typeof saved.total === "number" &&
                typeof saved.today === "number"
            ) {
                state = saved;
                if (state.date !== today) {
                    state.date = today;
                    state.today = 0;
                }
            }
        } catch (e) {
            // localStorage недоступен
        }
        state.total += 1;
        state.today += 1;
        try {
            localStorage.setItem(KEY, JSON.stringify(state));
        } catch (e) {
            // localStorage недоступен
        }
        var nf = new Intl.NumberFormat("ru-RU");
        element.textContent = "";
        var prefix = document.createElement("span");
        prefix.textContent = "Посещений: сегодня ";
        var todayCount = document.createElement("strong");
        todayCount.textContent = nf.format(state.today);
        var middle = document.createElement("span");
        middle.textContent = " · всего ";
        var totalCount = document.createElement("strong");
        totalCount.textContent = nf.format(state.total);
        element.appendChild(prefix);
        element.appendChild(todayCount);
        element.appendChild(middle);
        element.appendChild(totalCount);
    })();
})();
