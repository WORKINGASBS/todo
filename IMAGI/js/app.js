/* ==========================================================================
   CV Lab — Main Application Controller
   by blackshadow
   ========================================================================== */

(function () {
    'use strict';

    // Global registry for project constructors
    window.CVLAB = window.CVLAB || {};
    window.CVLAB.projects = {};
    window.CVLAB.register = function (id, constructor) {
        window.CVLAB.projects[id] = constructor;
    };

    var App = function () {
        this.projects = {};
        this.currentProject = 'welcome';
        this.stream = null;
        this.fps = 0;
        this.frameCount = 0;
        this.fpsTimer = 0;
        this.init();
    };

    App.prototype.init = function () {
        this.cacheDOM();
        this.registerProjects();
        this.bindEvents();
        this.startFPSMeter();
        this.checkFileProtocol();
    };

    App.prototype.checkFileProtocol = function () {
        if (window.location.protocol === 'file:') {
            this.showToast('Open with a local server (VS Code Live Server or "npx serve") for best results', 'warning');
        }
    };

    App.prototype.cacheDOM = function () {
        this.sidebar = document.getElementById('sidebar');
        this.sidebarToggle = document.getElementById('sidebarToggle');
        this.projectNav = document.getElementById('projectNav');
        this.projectSearch = document.getElementById('projectSearch');
        this.mainContent = document.getElementById('mainContent');
        this.cameraStatus = document.getElementById('cameraStatus');
        this.fpsCounter = document.getElementById('fpsCounter');
        this.toastContainer = document.getElementById('toastContainer');
    };

    App.prototype.registerProjects = function () {
        var self = this;
        Object.keys(window.CVLAB.projects).forEach(function (id) {
            var Ctor = window.CVLAB.projects[id];
            self.projects[id] = new Ctor(self);
        });
    };

    App.prototype.bindEvents = function () {
        var self = this;

        this.sidebarToggle.addEventListener('click', function () {
            self.sidebar.classList.toggle('collapsed');
        });

        this.projectNav.addEventListener('click', function (e) {
            var item = e.target.closest('.nav-item');
            if (item && item.dataset.project) {
                self.switchProject(item.dataset.project);
            }
        });

        this.mainContent.addEventListener('click', function (e) {
            var card = e.target.closest('.welcome-card');
            if (card && card.dataset.project) {
                self.switchProject(card.dataset.project);
            }
        });

        this.projectSearch.addEventListener('input', function (e) {
            self.filterProjects(e.target.value.toLowerCase());
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                self.switchProject('welcome');
            }
            if (e.key === 'b' && e.ctrlKey) {
                e.preventDefault();
                self.sidebar.classList.toggle('collapsed');
            }
        });
    };

    App.prototype.getCamera = function (videoElement) {
        var self = this;
        return new Promise(function (resolve, reject) {
            if (self.stream) {
                videoElement.srcObject = self.stream;
                self.updateCameraStatus(true);
                resolve(self.stream);
                return;
            }
            navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }
            }).then(function (s) {
                self.stream = s;
                videoElement.srcObject = s;
                self.updateCameraStatus(true);
                resolve(s);
            }).catch(function (err) {
                self.updateCameraStatus(false);
                self.showToast('Camera access denied or unavailable', 'error');
                reject(err);
            });
        });
    };

    App.prototype.releaseCamera = function (videoElement) {
        if (videoElement && videoElement.srcObject) {
            videoElement.srcObject = null;
        }
    };

    App.prototype.updateCameraStatus = function (online) {
        var dot = this.cameraStatus.querySelector('.status-dot');
        var text = this.cameraStatus.querySelector('.status-text');
        dot.classList.toggle('online', online);
        text.textContent = online ? 'Camera Online' : 'Camera Offline';
    };

    App.prototype.switchProject = function (projectId) {
        if (this.currentProject === projectId) return;

        if (this.currentProject !== 'welcome' && this.projects[this.currentProject]) {
            this.projects[this.currentProject].deactivate();
        }

        var navItems = document.querySelectorAll('.nav-item');
        for (var i = 0; i < navItems.length; i++) {
            navItems[i].classList.remove('active');
        }
        var navItem = document.querySelector('.nav-item[data-project="' + projectId + '"]');
        if (navItem) navItem.classList.add('active');

        var pages = document.querySelectorAll('.project-page');
        for (var i = 0; i < pages.length; i++) {
            pages[i].classList.remove('active');
        }
        var targetPage = document.getElementById('page-' + projectId);
        if (targetPage) targetPage.classList.add('active');

        this.currentProject = projectId;

        if (projectId !== 'welcome' && this.projects[projectId]) {
            this.projects[projectId].activate();
        }

        if (window.innerWidth <= 768) {
            this.sidebar.classList.remove('open');
        }

        if (projectId !== 'welcome') {
            this.showToast('Switched to ' + this.getProjectTitle(projectId), 'info');
        }
    };

    App.prototype.getProjectTitle = function (id) {
        var titles = {
            'face-detection': 'Face Detection',
            'color-detection': 'Color Detection',
            'virtual-drawing': 'Virtual Drawing',
            'hand-volume': 'Hand Volume Control',
            'motion-detector': 'Motion Detector',
            'qr-scanner': 'QR Scanner',
            'document-scanner': 'Document Scanner',
            'object-counter': 'Object Counter',
            'cartoon-filter': 'Cartoon Filter',
            'invisible-cloak': 'Invisible Cloak'
        };
        return titles[id] || id;
    };

    App.prototype.filterProjects = function (query) {
        var items = document.querySelectorAll('.nav-item');
        for (var i = 0; i < items.length; i++) {
            var title = items[i].querySelector('.nav-item-title');
            if (title) {
                items[i].style.display = title.textContent.toLowerCase().includes(query) ? 'flex' : 'none';
            }
        }
        var sections = document.querySelectorAll('.nav-section');
        for (var i = 0; i < sections.length; i++) {
            var visible = sections[i].querySelectorAll('.nav-item[style*="display: flex"], .nav-item:not([style])');
            sections[i].style.display = visible.length === 0 ? 'none' : 'block';
        }
    };

    App.prototype.startFPSMeter = function () {
        var self = this;
        var tick = function () {
            self.frameCount++;
            var now = performance.now();
            if (now - self.fpsTimer >= 1000) {
                self.fps = self.frameCount;
                self.frameCount = 0;
                self.fpsTimer = now;
                self.fpsCounter.textContent = self.fps + ' FPS';
            }
            requestAnimationFrame(tick);
        };
        this.fpsTimer = performance.now();
        tick();
    };

    App.prototype.showToast = function (message, type) {
        type = type || 'info';
        var icons = { info: 'i', success: '\u2713', error: '\u2717', warning: '\u26A0' };
        var toast = document.createElement('div');
        toast.className = 'toast ' + type;
        toast.innerHTML = '<span>' + (icons[type] || '') + '</span><span>' + message + '</span>';
        this.toastContainer.appendChild(toast);
        setTimeout(function () {
            toast.classList.add('removing');
            setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 300);
        }, 4000);
    };

    // Start the app when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { new App(); });
    } else {
        new App();
    }

})();