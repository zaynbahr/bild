/* ==========================================================================
   BILD Production — site behaviour
   1. Mobile navigation
   2. Section filtering on the grid
   3. Video tiles
   4. Grid: row by row columns, and the home mosaic
   5. Reveal on scroll
   6. Logo / Home (in place, no reload when the browser allows it)
   7. Image lightbox (project pages)
   ========================================================================== */

(function () {
    'use strict';

    var body = document.body;
    var navToggle = document.getElementById('navToggle');
    var applyFilterFn = null;

    var closeMenu = function () {
        body.classList.remove('nav-open');
        if (navToggle) {
            navToggle.setAttribute('aria-expanded', 'false');
        }
    };

    /* 1. Mobile navigation ------------------------------------------------ */
    if (navToggle) {
        navToggle.addEventListener('click', function () {
            var open = body.classList.toggle('nav-open');
            navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && body.classList.contains('nav-open')) {
                closeMenu();
            }
        });
    }

    /* 2. Section filtering on the grid ------------------------------------- */
    var initFilter = function () {
        var grid = document.getElementById('grid');
        var filterLinks = Array.prototype.slice.call(
            document.querySelectorAll('.site-nav a[data-filter]')
        );

        applyFilterFn = null;

        if (!grid || !filterLinks.length || grid.getAttribute('data-filterable') !== 'true') {
            return;
        }

        var tiles = Array.prototype.slice.call(grid.querySelectorAll('.tile'));

        applyFilterFn = function (section, updateUrl) {
            tiles.forEach(function (tile) {
                var categories = (tile.getAttribute('data-categories') || '').split(' ');
                var show = section === 'all' || categories.indexOf(section) !== -1;
                tile.classList.toggle('is-hidden', !show);
                if (show) {
                    tile.classList.add('is-visible');
                }
            });

            filterLinks.forEach(function (link) {
                link.classList.toggle('is-active', link.getAttribute('data-filter') === section);
            });

            if (updateUrl && window.history && window.history.replaceState) {
                var url = section === 'all'
                    ? 'index.html'
                    : 'section-' + encodeURIComponent(section) + '.html';
                window.history.replaceState({}, '', url);
            }
        };

        filterLinks.forEach(function (link) {
            link.addEventListener('click', function (event) {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
                    return;
                }
                event.preventDefault();
                applyFilterFn(link.getAttribute('data-filter'), true);
                closeMenu();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        });
    };

    /* 3. Video tiles -------------------------------------------------------
       Desktop with a mouse: the clip plays on hover.
       Touch devices (no hover): the clip plays by itself when it scrolls into
       view and pauses when it leaves. */
    var initVideos = function () {
        var videoTiles = Array.prototype.slice.call(document.querySelectorAll('.tile[data-video]'));

        if (!videoTiles.length) {
            return;
        }

        var canHover = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

        var buildVideo = function (tile) {
            var frame = tile.querySelector('.tile__frame');
            var source = tile.getAttribute('data-video');
            if (!frame || !source) {
                return null;
            }
            var poster = tile.querySelector('.tile__img');
            var video = document.createElement('video');
            video.className = 'tile__video';
            video.muted = true;
            video.defaultMuted = true;
            video.loop = true;
            video.playsInline = true;
            video.setAttribute('muted', '');
            video.setAttribute('playsinline', '');
            video.setAttribute('webkit-playsinline', '');
            video.setAttribute('preload', 'none');
            video.setAttribute('aria-hidden', 'true');
            /* No poster attribute: the cover image behind the clip stays visible
               until the clip really has frames, so nothing half loaded can show. */
            video.src = source;
            frame.appendChild(video);
            return video;
        };

        var startVideo = function (tile) {
            var video = tile.querySelector('.tile__video') || buildVideo(tile);
            if (!video) {
                return;
            }
            /* The clip is only revealed once it really has frames, so the
               poster never turns into a broken media icon while it loads. */
            if (!video.__wired) {
                video.__wired = true;
                video.addEventListener('playing', function () {
                    tile.classList.add('is-playing');
                });
            }
            var attempt = video.play();
            if (attempt && typeof attempt.catch === 'function') {
                attempt.catch(function () { /* blocked: the poster stays visible */ });
            }
        };

        var stopVideo = function (tile) {
            var video = tile.querySelector('.tile__video');
            if (video) {
                video.pause();
            }
            tile.classList.remove('is-playing');
        };

        if (canHover) {
            videoTiles.forEach(function (tile) {
                tile.addEventListener('mouseenter', function () { startVideo(tile); });
                tile.addEventListener('mouseleave', function () { stopVideo(tile); });
                tile.addEventListener('focus', function () { startVideo(tile); });
                tile.addEventListener('blur', function () { stopVideo(tile); });
            });
        } else if ('IntersectionObserver' in window) {
            var videoObserver = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        startVideo(entry.target);
                    } else {
                        stopVideo(entry.target);
                    }
                });
            }, { threshold: 0.35 });

            videoTiles.forEach(function (tile) {
                videoObserver.observe(tile);
            });
        } else {
            videoTiles.forEach(function (tile) { startVideo(tile); });
        }
    };

    /* 4. Grid columns -------------------------------------------------------
       Tiles are placed row by row: 1 2 3 across the top, then 4 5 6, and so
       on. Position of a tile depends only on its place in the list, never on
       how tall the tiles are, so the order is the same on every screen and
       never shifts while images load. */
    var columnsFor = function () {
        if (window.matchMedia('(max-width: 639px)').matches) {
            return 1;
        }
        if (window.matchMedia('(max-width: 1023px)').matches) {
            return 2;
        }
        return 3;
    };

    var buildGrid = function (grid, force) {
        var wanted = columnsFor();

        if (grid.classList.contains('grid--two')) {
            wanted = Math.min(2, wanted);
        }
        var tiles = grid.__tiles;

        if (!tiles) {
            tiles = Array.prototype.slice.call(grid.children).filter(function (child) {
                return child.classList && child.classList.contains('tile');
            });
            grid.__tiles = tiles;
            grid.__columns = 0;
        }

        if (!force && grid.__columns === wanted) {
            return;
        }

        Array.prototype.slice.call(grid.querySelectorAll('.grid__col')).forEach(function (col) {
            grid.removeChild(col);
        });

        var columns = [];
        for (var i = 0; i < wanted; i++) {
            var column = document.createElement('div');
            column.className = 'grid__col';
            grid.appendChild(column);
            columns.push(column);
        }

        /* Row by row, left to right: 1 2 3 / 4 5 6 ... so the order never
           depends on the height of the pictures. */
        tiles.forEach(function (tile, index) {
            columns[index % wanted].appendChild(tile);
        });

        grid.__columns = wanted;
    };

    /* The home grid --------------------------------------------------------
       Full width masonry in three columns. Featured tiles take two columns,
       the rest one, and every tile keeps its own picture's proportions.
       Big tiles take two columns. Every tile is placed at the highest free
       spot that fits it, so the mosaic never leaves a hole, and every tile
       keeps the proportions of its own picture. */
    var mosaicRatio = function (tile) {
        if (tile.__ratio) {
            return tile.__ratio;
        }
        var img = tile.querySelector('.tile__img');
        var w = img ? (parseFloat(img.getAttribute('width')) || img.naturalWidth) : 0;
        var h = img ? (parseFloat(img.getAttribute('height')) || img.naturalHeight) : 0;
        tile.__ratio = (w && h) ? h / w : 0.75;
        return tile.__ratio;
    };

    var initMosaic = function () {
        var grids = Array.prototype.slice.call(document.querySelectorAll('.grid-mosaic'));

        grids.forEach(function (grid) {
            if (grid.hasAttribute('data-grid')) {
                return;
            }

            /* Only pack the grid when CSS lays it out as a grid. The full width
               layout is a plain block list, one picture per row. */
            if (window.getComputedStyle(grid).display !== 'grid') {
                return;
            }

            var tiles = Array.prototype.slice.call(grid.querySelectorAll('.tile'));
            if (!tiles.length) {
                return;
            }

            var style = window.getComputedStyle(grid);
            var gap = parseFloat(style.columnGap) || 20;
            var width = grid.clientWidth;
            var columns = width < 640 ? 1 : (width < 1024 ? 2 : 3);

            var reset = function () {
                grid.style.height = '';
                tiles.forEach(function (tile) {
                    tile.style.position = '';
                    tile.style.left = '';
                    tile.style.top = '';
                    tile.style.width = '';
                });
            };

            if (columns === 1) {
                reset();
                return;
            }

            var colWidth = (width - gap * (columns - 1)) / columns;
            var heights = [];
            for (var i = 0; i < columns; i++) {
                heights.push(0);
            }

            tiles.forEach(function (tile) {
                var span = tile.classList.contains('tile--large') ? Math.min(2, columns) : 1;
                var best = null;

                for (var c = 0; c + span <= columns; c++) {
                    var y = 0;
                    for (var k = c; k < c + span; k++) {
                        y = Math.max(y, heights[k]);
                    }
                    if (best === null || y < best.y - 0.5) {
                        best = { c: c, y: y };
                    }
                }

                var w = colWidth * span + gap * (span - 1);
                var h = Math.round(w * mosaicRatio(tile));

                tile.style.position = 'absolute';
                tile.style.left = Math.round(best.c * (colWidth + gap)) + 'px';
                tile.style.top = Math.round(best.y) + 'px';
                tile.style.width = Math.round(w) + 'px';

                for (var m = best.c; m < best.c + span; m++) {
                    heights[m] = best.y + h + gap;
                }
            });

            grid.style.height = Math.round(Math.max.apply(null, heights) - gap) + 'px';
        });
    };

    /* Block grid (the /v2 comparison version): rows are filled until they
       span the whole width, then every tile in the row is given the same
       height and its width follows its own picture's proportions. No crop,
       no holes, and a dense block pattern. */
    var initBlocks = function () {
        var grids = Array.prototype.slice.call(document.querySelectorAll('[data-grid="blocks"]'));

        grids.forEach(function (grid) {
            var tiles = Array.prototype.slice.call(grid.querySelectorAll('.tile'));
            if (!tiles.length) {
                return;
            }

            var style = window.getComputedStyle(grid);
            var gap = parseFloat(style.columnGap) || 20;
            var width = grid.clientWidth;
            var columns = width < 640 ? 1 : (width < 1024 ? 2 : 3);

            var reset = function () {
                grid.style.height = '';
                tiles.forEach(function (tile) {
                    tile.style.position = '';
                    tile.style.left = '';
                    tile.style.top = '';
                    tile.style.width = '';
                    tile.style.height = '';
                });
            };

            if (columns === 1) {
                reset();
                return;
            }

            /* Big blocks: the opening row carries two pictures only, and the
               rows after it close as soon as they reach the target height. */
            var target = columns === 2 ? 380 : 470;
            var maxPerRow = columns === 2 ? 2 : 3;
            var rows = [];
            var row = [];
            var ratioSum = 0;

            tiles.forEach(function (tile) {
                var ratio = 1 / mosaicRatio(tile);
                row.push({ tile: tile, ratio: ratio });
                ratioSum += ratio;

                var height = (width - gap * (row.length - 1)) / ratioSum;
                var limit = rows.length === 0 ? 2 : maxPerRow;
                var tall = rows.length === 0 && row.length === 2 && height > 700;

                if (row.length >= limit || tall || height <= target) {
                    rows.push(row);
                    row = [];
                    ratioSum = 0;
                }
            });

            if (row.length) {
                rows.push(row);
            }

            /* Never leave a single tile alone on the last row: it would have to
               stretch across the whole width. */
            if (rows.length > 1 && rows[rows.length - 1].length === 1) {
                var last = rows[rows.length - 1];
                var previous = rows[rows.length - 2];
                if (previous.length > 1) {
                    last.unshift(previous.pop());
                }
            }

            /* A picture on a plain white background reads as empty space, so
               it never takes the first (left) slot of a row: it is swapped
               with the first ordinary picture in the same row. */
            rows.forEach(function (line) {
                if (line.length < 2 || !line[0].tile.classList.contains('tile--plain')) {
                    return;
                }
                for (var i = 1; i < line.length; i++) {
                    if (!line[i].tile.classList.contains('tile--plain')) {
                        var swap = line[0];
                        line[0] = line[i];
                        line[i] = swap;
                        break;
                    }
                }
            });

            /* Every row is closed on the exact page width: the height of the
               row follows from the widths of the pictures inside it. */
            var y = 0;
            rows.forEach(function (line) {
                var sum = 0;
                line.forEach(function (item) { sum += item.ratio; });
                var height = (width - gap * (line.length - 1)) / sum;
                var widths = line.map(function (item) { return item.ratio * height; });

                /* A picture on a plain background stays a small tile: its width
                   is capped, and the room it frees goes to the fuller pictures
                   in the same row. */
                var isPlain = line.map(function (item) { return item.tile.classList.contains('tile--plain'); });
                var plainCount = isPlain.filter(Boolean).length;

                if (plainCount > 0 && plainCount < line.length) {
                    var cap = Math.round(width * 0.15);
                    var taken = 0;
                    var normalRatio = 0;

                    line.forEach(function (item, index) {
                        if (isPlain[index]) {
                            widths[index] = Math.min(widths[index], cap);
                            taken += widths[index];
                        } else {
                            normalRatio += item.ratio;
                        }
                    });

                    var left = width - gap * (line.length - 1) - taken;
                    line.forEach(function (item, index) {
                        if (!isPlain[index] && normalRatio > 0) {
                            widths[index] = (item.ratio / normalRatio) * left;
                        }
                    });
                }

                var x = 0;

                line.forEach(function (item, index) {
                    var w = widths[index];
                    if (index === line.length - 1) {
                        w = width - x;
                    }
                    item.tile.style.position = 'absolute';
                    item.tile.style.left = Math.round(x) + 'px';
                    item.tile.style.top = Math.round(y) + 'px';
                    item.tile.style.width = Math.round(w) + 'px';
                    item.tile.style.height = Math.round(height) + 'px';
                    x += w + gap;
                });

                y += height + gap;
            });

            grid.style.height = Math.round(y - gap) + 'px';
        });
    };

    /* The grid is plain CSS columns: nothing is rebuilt or reordered in
       JavaScript, so scrolling never moves the page. */
    var initGrid = function () {};

    /* 5. Reveal on scroll -------------------------------------------------- */
    var initReveal = function () {
        var revealTargets = Array.prototype.slice.call(document.querySelectorAll('.tile'));

        if (!revealTargets.length) {
            return;
        }

        if ('IntersectionObserver' in window) {
            var observer = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                        observer.unobserve(entry.target);
                    }
                });
            }, { rootMargin: '120px 0px', threshold: 0.01 });

            revealTargets.forEach(function (tile) {
                observer.observe(tile);
            });
        } else {
            revealTargets.forEach(function (tile) {
                tile.classList.add('is-visible');
            });
        }
    };

    /* Everything that has to be (re)bound after the page content changes. */
    var initContent = function () {
        initGrid();
        initMosaic();
        initBlocks();
        initFilter();
        initVideos();
        initReveal();
    };

    /* Images that finish loading can change a tile's height by a pixel, so the
       columns are balanced again once every picture is in. */
    window.addEventListener('load', function () {
        Array.prototype.slice.call(document.querySelectorAll('.grid')).forEach(function (grid) {
            buildGrid(grid, true);
        });
        initMosaic();
    });

    var resizeTimer = null;
    window.addEventListener('resize', function () {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(function () { initMosaic(); initBlocks(); }, 150);
    });

    /* 6. Logo / Home -------------------------------------------------------
       On the home page the logo clears the filter. From any other page it
       loads the home page in place — same header, no full reload — and falls
       back to a normal navigation whenever that is not possible. */
    var swapHome = function (href) {
        return fetch(href, { credentials: 'same-origin' })
            .then(function (response) {
                if (!response.ok) {
                    throw new Error('home unavailable');
                }
                return response.text();
            })
            .then(function (html) {
                var doc = new DOMParser().parseFromString(html, 'text/html');
                var fresh = doc.getElementById('siteMain');
                var current = document.getElementById('siteMain');
                if (!fresh || !current) {
                    throw new Error('no main element');
                }
                current.innerHTML = fresh.innerHTML;
                document.title = doc.title;
                body.className = doc.body.className;
                closeMenu();
                initContent();
                window.history.pushState({ home: true }, '', href);
                window.scrollTo(0, 0);
            })
            .catch(function () {
                window.location.href = href;
            });
    };

    var logo = document.querySelector('.logo');

    if (logo) {
        logo.addEventListener('click', function (event) {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
                return;
            }
            if (!(window.history && window.history.pushState) || !window.fetch || !window.DOMParser) {
                return;
            }

            event.preventDefault();

            if (applyFilterFn) {
                applyFilterFn('all', true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }

            swapHome(logo.getAttribute('href') || 'index.php');
        });
    }

    window.addEventListener('popstate', function () {
        window.location.reload();
    });

    /* 7. Lightbox (project pages) ------------------------------------------ */
    var initLightbox = function () {
        var triggers = Array.prototype.slice.call(document.querySelectorAll('[data-lightbox]'));

        if (!triggers.length) {
            return;
        }

        var box = document.getElementById('lightbox');
        if (!box) {
            return;
        }

        var image = box.querySelector('.lightbox__img');
        var caption = box.querySelector('.lightbox__caption');
        var closeButton = box.querySelector('.lightbox__close');
        var prevButton = box.querySelector('.lightbox__arrow--prev');
        var nextButton = box.querySelector('.lightbox__arrow--next');
        var current = 0;

        var show = function (index) {
            current = (index + triggers.length) % triggers.length;
            var trigger = triggers[current];
            image.setAttribute('src', trigger.getAttribute('href'));
            image.setAttribute('alt', trigger.getAttribute('data-caption') || '');
            caption.textContent = trigger.getAttribute('data-caption') || '';

            var single = triggers.length < 2;
            prevButton.hidden = single;
            nextButton.hidden = single;
        };

        var open = function (index) {
            show(index);
            box.hidden = false;
            body.style.overflow = 'hidden';
        };

        var close = function () {
            box.hidden = true;
            body.style.overflow = '';
            image.removeAttribute('src');
        };

        triggers.forEach(function (trigger, index) {
            trigger.addEventListener('click', function (event) {
                event.preventDefault();
                open(index);
            });
        });

        closeButton.addEventListener('click', close);
        prevButton.addEventListener('click', function () { show(current - 1); });
        nextButton.addEventListener('click', function () { show(current + 1); });

        box.addEventListener('click', function (event) {
            if (event.target === box) {
                close();
            }
        });

        document.addEventListener('keydown', function (event) {
            if (box.hidden) {
                return;
            }
            if (event.key === 'Escape') {
                close();
            } else if (event.key === 'ArrowLeft') {
                show(current - 1);
            } else if (event.key === 'ArrowRight') {
                show(current + 1);
            }
        });
    };

    initContent();
    initLightbox();
})();
