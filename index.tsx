/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import markdownit from 'markdown-it';
import { windowOpen } from 'safevalues/dom';

// FIX: Add type definitions for data models.
interface User {
  username: string;
  password?: string;
  fullName: string;
  group: string;
  role: 'admin' | 'student';
  avatar?: string;
  phone?: string;
  telegram?: string;
  registrationTimestamp?: number;
}

interface Announcement {
  id: string;
  text: string;
  author: string;
  authorUsername: string;
  timestamp: number;
  pinned: boolean;
  likes: string[];
}

interface File {
  id: string;
  name: string;
  link: string;
  author: string;
  timestamp: number;
}

interface Rating {
  username: string;
  rating: number;
}

// --- Main App Class (Pure JavaScript) ---
class Dof3tnaApp {
  // FIX: Declare class properties to resolve multiple 'does not exist on type' errors.
  currentUser: User | null;
  users: User[];
  announcements: Announcement[];
  files: File[];
  ratings: Rating[];
  md: markdownit;
  onConfirmAction: (() => void) | null;
  studentTimerInterval: ReturnType<typeof setInterval> | null;
  currentView: string;

  constructor() {
    this.currentUser = null;
    this.users = [];
    this.announcements = [];
    this.files = [];
    this.ratings = [];
    this.md = markdownit({ html: true, linkify: true });
    this.onConfirmAction = null;
    this.studentTimerInterval = null;
    this.currentView = 'announcements'; // Default view
    this.init();
  }

  // --- Initialization ---
  init() {
    this.loadFromLocalStorage();
    this.setupAdminAccounts();

    // Splash Screen Logic
    const splashScreen = document.getElementById('splash-screen');
    if (splashScreen) {
      setTimeout(() => {
        splashScreen.style.opacity = '0';
        setTimeout(() => {
          splashScreen.style.display = 'none';
          this.showInitialView();
        }, 1000);
      }, 5000);
    } else {
      // Fallback if splash screen is missing
      this.showInitialView();
    }

    this.attachEventListeners();
  }

  showInitialView() {
    const loggedInUser = localStorage.getItem('currentUser');
    if (loggedInUser) {
      try {
        this.currentUser = JSON.parse(loggedInUser);
        if (this.currentUser.username === 'manar') {
          document.body.classList.add('theme-manar');
        }
        this.showView('app-view');
        this.renderApp();
      } catch (e) {
        console.error('Failed to parse currentUser from localStorage', e);
        localStorage.removeItem('currentUser'); // Clear corrupted data
        this.showView('login-view');
      }
    } else {
      this.showView('login-view');
    }
  }

  setupAdminAccounts() {
    const admins: User[] = [
      {
        username: 'trou',
        password: '20',
        fullName: 'علي ميثم',
        group: 'Admin',
        role: 'admin',
      },
      {
        username: 'crryhot',
        password: '239',
        fullName: 'عباس خالد',
        group: 'Admin',
        role: 'admin',
      },
      {
        username: 'manar',
        password: '27',
        fullName: 'منار علي',
        group: 'Admin',
        role: 'admin',
      },
    ];

    admins.forEach(admin => {
      if (!this.users.find(u => u.username === admin.username)) {
        this.users.push(admin);
      }
    });
    this.saveToLocalStorage('users', this.users);
  }

  // --- View Management ---
  showView(viewId: string) {
    document.querySelectorAll('.view').forEach(view => {
      // FIX: Cast Element to HTMLElement to access style property.
      (view as HTMLElement).style.display = 'none';
    });
    const view = document.getElementById(viewId);
    if (view) {
      view.style.display =
        viewId === 'login-view' || viewId === 'register-view'
          ? 'flex'
          : 'block';
    }
  }

  renderApp() {
    if (!this.currentUser) return;

    // Update Header
    (document.getElementById('user-fullname') as HTMLElement).textContent =
      this.currentUser.fullName;
    const headerAvatar = document.getElementById(
      'header-avatar',
    ) as HTMLImageElement;
    if (headerAvatar) {
      // FIX: Cast to HTMLImageElement to access src property.
      headerAvatar.src =
        this.currentUser.avatar ||
        'https://i.ibb.co/6y1v1kP/avatar-placeholder.png';
    }

    // Show/Hide Admin specific elements
    const studentRegisterNav = document.getElementById(
      'student-register-nav-btn',
    ) as HTMLElement;
    if (studentRegisterNav) {
      studentRegisterNav.style.display =
        this.currentUser.role === 'admin' ? 'flex' : 'none';
    }

    // Show/Hide Student specific elements
    const rateAppNav = document.getElementById(
      'rate-app-nav-btn',
    ) as HTMLElement;
    if (rateAppNav) {
      rateAppNav.style.display =
        this.currentUser.role === 'student' ? 'flex' : 'none';
    }

    this.renderAnnouncements();
    this.updateActiveNav('announcements');
  }

  // --- Rendering Content ---
  renderAnnouncements() {
    const contentEl = document.getElementById('app-content') as HTMLElement;
    const canManage = this.currentUser?.role === 'admin';

    let fabButton = '';
    if (canManage) {
      fabButton = `<button class="fab" id="add-announcement-btn" title="إضافة تبليغ"><i class="fa-solid fa-plus"></i></button>`;
    }

    contentEl.innerHTML = `
      <div class="content-view">
        <div class="page-title">
          <h1>التبليغات</h1>
          ${fabButton}
        </div>
        <div id="announcements-list"></div>
      </div>
    `;

    const listEl = document.getElementById('announcements-list') as HTMLElement;
    if (this.announcements.length === 0) {
      listEl.innerHTML = `<p class="empty-state">لا توجد تبليغات حالياً.</p>`;
    } else {
      const sortedAnnouncements = [...this.announcements].sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) || b.timestamp - a.timestamp,
      );
      listEl.innerHTML = sortedAnnouncements
        .map(ann => this.createAnnouncementCard(ann))
        .join('');
    }
    this.attachDynamicEventListeners();
  }

  createAnnouncementCard(ann: Announcement) {
    const canManage = this.currentUser?.role === 'admin';
    const isAdminPost = ['علي ميثم', 'عباس خالد', 'منار علي'].includes(
      ann.author,
    );
    const authorClass = isAdminPost ? 'admin-name' : '';
    const liked = this.currentUser
      ? ann.likes.includes(this.currentUser.username)
      : false;

    return `
        <div class="card announcement-card ${ann.pinned ? 'pinned' : ''}" data-id="${ann.id}">
            <div class="card-header">
                 ${
                   canManage
                     ? `
                    <div class="card-actions">
                         <button class="pin-btn" title="تثبيت"><i class="fa-solid ${ann.pinned ? 'fa-thumbtack' : 'fa-thumbtack'}"></i></button>
                        <button class="delete-btn" title="حذف"><i class="fa-solid fa-trash-alt"></i></button>
                    </div>
                `
                     : ''
                 }
            </div>
            <div class="card-content">${this.md.render(ann.text)}</div>
            <div class="card-footer">
                <div>
                    <span class="poster-name ${authorClass}">${ann.author}</span>
                    <br>
                    <span>${new Date(ann.timestamp).toLocaleString('ar-EG')}</span>
                </div>
                <button class="like-btn ${liked ? 'liked' : ''}" data-id="${ann.id}">
                    <i class="fa-solid fa-heart"></i> ${ann.likes.length}
                </button>
            </div>
        </div>
    `;
  }

  renderFiles() {
    const contentEl = document.getElementById('app-content') as HTMLElement;
    const canManage = this.currentUser?.role === 'admin';

    let fabButton = '';
    if (canManage) {
      fabButton = `<button class="fab" id="add-file-btn" title="إضافة ملف"><i class="fa-solid fa-plus"></i></button>`;
    }

    contentEl.innerHTML = `
      <div class="content-view">
        <div class="page-title">
          <h1>الملفات الدراسية</h1>
          ${fabButton}
        </div>
        <div id="files-list"></div>
      </div>
    `;
    const listEl = document.getElementById('files-list') as HTMLElement;
    if (this.files.length === 0) {
      listEl.innerHTML = `<p class="empty-state">لا توجد ملفات حالياً.</p>`;
    } else {
      const sortedFiles = [...this.files].sort(
        (a, b) => b.timestamp - a.timestamp,
      );
      listEl.innerHTML = sortedFiles
        .map(file => this.createFileCard(file))
        .join('');
    }
    this.attachDynamicEventListeners();
  }

  createFileCard(file: File) {
    const canManage = this.currentUser?.role === 'admin';
    return `
        <div class="card file-card" data-id="${file.id}">
            <div class="card-header">
                <a href="${file.link}" target="_blank" rel="noopener noreferrer">
                    <i class="fa-solid fa-file-alt"></i>
                    <span class="card-title">${file.name}</span>
                </a>
                ${canManage ? `<button class="delete-btn" title="حذف"><i class="fa-solid fa-trash-alt"></i></button>` : ''}
            </div>
        </div>
      `;
  }

  renderTools() {
    const contentEl = document.getElementById('app-content') as HTMLElement;
    contentEl.innerHTML = `
        <div class="content-view">
             <div class="page-title"><h1>الأدوات</h1></div>
             <div class="tools-grid">
                <div class="tool-card" data-url="https://www.ilovepdf.com/ar/jpg_to_pdf"><i class="fa-solid fa-file-image"></i><span>صورة الى PDF</span></div>
                <div class="tool-card" data-url="https://www.ilovepdf.com/ar/word_to_pdf"><i class="fa-solid fa-file-word"></i><span>Word الى PDF</span></div>
                <div class="tool-card" data-url="https://www.ilovepdf.com/ar/excel_to_pdf"><i class="fa-solid fa-file-excel"></i><span>Excel الى PDF</span></div>
                <div class="tool-card" data-url="https://www.ilovepdf.com/ar/powerpoint_to_pdf"><i class="fa-solid fa-file-powerpoint"></i><span>PowerPoint الى PDF</span></div>
                <div class="tool-card" data-url="https://chatgpt.com/"><i class="fa-solid fa-robot"></i><span>ذكاء اصطناعي</span></div>
             </div>
        </div>
     `;
    this.attachDynamicEventListeners();
  }

  renderRateApp() {
    const contentEl = document.getElementById('app-content') as HTMLElement;
    const userRating =
      this.ratings.find(r => r.username === this.currentUser?.username)
        ?.rating || 0;

    contentEl.innerHTML = `
        <div class="content-view rate-container">
            <div class="page-title" style="justify-content:center;"><h1>تقييم التطبيق</h1></div>
            <p>ما هو تقييمك لتطبيق دفعتنا؟</p>
            <div class="stars" id="rating-stars">
                ${[1, 2, 3, 4, 5].map(i => `<i class="fa-solid fa-star" data-value="${i}"></i>`).join('')}
            </div>
            <p id="rating-thanks" style="display:none; color: var(--color-gold);">شكراً لتقييمك!</p>
            <div id="ratings-summary"></div>
        </div>
    `;
    this.updateStars(userRating);
    this.renderRatingsSummary();
    this.attachDynamicEventListeners();
  }

  formatTimeSince(timestamp: number) {
    if (!timestamp) return 'غير متوفر';
    const now = Date.now();
    const secondsPast = Math.floor((now - timestamp) / 1000);

    const hours = Math.floor(secondsPast / 3600);
    const minutes = Math.floor((secondsPast % 3600) / 60);
    const seconds = secondsPast % 60;

    const paddedHours = String(hours).padStart(2, '0');
    const paddedMinutes = String(minutes).padStart(2, '0');
    const paddedSeconds = String(seconds).padStart(2, '0');

    return `${paddedHours}:${paddedMinutes}:${paddedSeconds}`;
  }

  renderStudentRegister() {
    if (this.studentTimerInterval) {
      clearInterval(this.studentTimerInterval);
    }

    const newStudentName = localStorage.getItem('dof3tna_new_registration');
    if (newStudentName) {
      this.showToast(
        `تم تسجيل طالب جديد: ${newStudentName}`,
        'fa-solid fa-user-plus',
      );
      localStorage.removeItem('dof3tna_new_registration');
    }

    const contentEl = document.getElementById('app-content') as HTMLElement;
    const students = this.users.filter(u => u.role === 'student');
    contentEl.innerHTML = `
        <div class="content-view">
             <div class="page-title"><h1>سجل الطلاب</h1></div>
             <div id="student-list">
                ${
                  students.length > 0
                    ? students
                        .map(
                          s => `
                    <div class="student-list-item">
                        <div class="student-info">
                            <p><span class="label">الاسم:</span> ${s.fullName}</p>
                            <p><span class="label">الكروب:</span> ${s.group}</p>
                            <p><span class="label">يوزر:</span> ${s.username}</p>
                            <p><span class="label">رمز:</span> ${s.password}</p>
                            <p><span class="label">مدة التسجيل:</span> <span class="registration-timer" data-timestamp="${s.registrationTimestamp || ''}"></span></p>
                        </div>
                    </div>
                `,
                        )
                        .join('')
                    : '<p class="empty-state">لا يوجد طلاب مسجلون.</p>'
                }
             </div>
        </div>
     `;

    const updateTimers = () => {
      document.querySelectorAll('.registration-timer').forEach(timerEl => {
        // FIX: Cast Element to HTMLElement to access dataset property.
        const timestamp = (timerEl as HTMLElement).dataset.timestamp;
        if (timestamp) {
          timerEl.textContent = this.formatTimeSince(Number(timestamp));
        } else {
          timerEl.textContent = 'غير متوفر';
        }
      });
    };

    updateTimers(); // Initial call
    this.studentTimerInterval = setInterval(updateTimers, 1000);
  }

  // --- Data & State Management ---
  login(username, password) {
    document.body.className = ''; // Reset themes
    const user = this.users.find(
      u => u.username === username && u.password === password,
    );
    if (user) {
      this.currentUser = user;
      if (this.currentUser.username === 'manar') {
        document.body.classList.add('theme-manar');
      }
      localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
      this.showView('app-view');
      this.renderApp();
      return true;
    }
    return false;
  }

  register(user: Omit<User, 'role' | 'avatar' | 'phone' | 'telegram'>) {
    if (this.users.some(u => u.username === user.username)) {
      return false; // Username already exists
    }
    const newUser: User = { ...user, role: 'student' };
    this.users.push(newUser);
    this.saveToLocalStorage('users', this.users);

    // Set flag for admin notification
    localStorage.setItem('dof3tna_new_registration', newUser.fullName);

    this.currentUser = newUser;
    localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
    this.showView('app-view');
    this.renderApp();
    this.showToast('تم تسجيل حسابك بنجاح. أهلاً بك!');
    return true;
  }

  logout() {
    this.currentUser = null;
    localStorage.removeItem('currentUser');
    document.body.className = ''; // Reset theme
    this.showView('login-view');
  }

  updateProfile(data: Partial<User>) {
    if (!this.currentUser) return;
    this.currentUser = { ...this.currentUser, ...data };

    const userIndex = this.users.findIndex(
      u => u.username === this.currentUser!.username,
    );
    if (userIndex > -1) {
      this.users[userIndex] = this.currentUser;
    }

    localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
    this.saveToLocalStorage('users', this.users);
    this.renderApp();
  }

  loadFromLocalStorage() {
    try {
      this.users = JSON.parse(localStorage.getItem('users') || '[]');
      this.announcements = JSON.parse(
        localStorage.getItem('announcements') || '[]',
      );
      this.files = JSON.parse(localStorage.getItem('files') || '[]');
      this.ratings = JSON.parse(localStorage.getItem('ratings') || '[]');
    } catch (e) {
      console.error('Could not load data from localStorage, resetting.', e);
      this.users = [];
      this.announcements = [];
      this.files = [];
      this.ratings = [];
    }
  }

  saveToLocalStorage(key: string, data: any) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  // --- Event Handlers ---
  attachEventListeners() {
    // Login & Register
    document.getElementById('login-form')?.addEventListener('submit', e => {
      e.preventDefault();
      // FIX: Cast to HTMLInputElement to access value property.
      const username = (document.getElementById('username') as HTMLInputElement)
        .value;
      const password = (document.getElementById('password') as HTMLInputElement)
        .value;
      if (!this.login(username, password)) {
        (document.getElementById('login-error') as HTMLElement).textContent =
          'اسم المستخدم أو الرمز السري غير صحيح.';
      }
    });

    document.getElementById('register-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const user = {
        // FIX: Cast to HTMLInputElement to access value property.
        username: (
          document.getElementById('reg-username') as HTMLInputElement
        ).value,
        password: (
          document.getElementById('reg-password') as HTMLInputElement
        ).value,
        fullName: (
          document.getElementById('reg-fullname') as HTMLInputElement
        ).value,
        group: (document.getElementById('reg-group') as HTMLInputElement)
          .value,
        registrationTimestamp: Date.now(),
      };
      if (!this.register(user)) {
        (
          document.getElementById('register-error') as HTMLElement
        ).textContent = 'اسم المستخدم هذا موجود بالفعل.';
      }
    });

    document
      .getElementById('show-register-link')
      ?.addEventListener('click', e => {
        e.preventDefault();
        this.showView('register-view');
      });
    document.getElementById('show-login-link')?.addEventListener('click', e => {
      e.preventDefault();
      this.showView('login-view');
    });

    // Header
    document
      .getElementById('logout-btn')
      ?.addEventListener('click', () => this.logout());
    document
      .getElementById('profile-btn')
      ?.addEventListener('click', () => this.openProfileModal());
    document
      .getElementById('refresh-btn')
      ?.addEventListener('click', () => this.refreshCurrentView());

    // Navigation
    document.querySelector('.bottom-nav')?.addEventListener('click', e => {
      // FIX: Cast event target to HTMLElement to use closest.
      const target = (e.target as HTMLElement).closest('.nav-btn');
      if (target) {
        const view = target.getAttribute('data-view');

        if (this.studentTimerInterval && view !== 'register') {
          clearInterval(this.studentTimerInterval);
          this.studentTimerInterval = null;
        }

        if (view) {
          this.updateActiveNav(view);
          switch (view) {
            case 'announcements':
              this.renderAnnouncements();
              break;
            case 'files':
              this.renderFiles();
              break;
            case 'tools':
              this.renderTools();
              break;
            case 'rate':
              this.renderRateApp();
              break;
            case 'register':
              this.renderStudentRegister();
              break;
          }
        }
      }
    });

    // Modals
    document.querySelectorAll('.close-modal-btn').forEach(btn => {
      btn.addEventListener('click', () => this.closeAllModals());
    });
    document.getElementById('profile-form')?.addEventListener('submit', e => {
      e.preventDefault();
      this.handleProfileUpdate();
    });
    document
      .getElementById('add-announcement-form')
      ?.addEventListener('submit', e => {
        e.preventDefault();
        this.handleAddAnnouncement();
      });
    document.getElementById('add-file-form')?.addEventListener('submit', e => {
      e.preventDefault();
      this.handleAddFile();
    });
    document
      .getElementById('change-avatar-btn')
      ?.addEventListener('click', () => {
        (document.getElementById('avatar-upload') as HTMLElement).click();
      });
    document.getElementById('avatar-upload')?.addEventListener('change', e => {
      this.handleAvatarChange(e);
    });
    // Confirmation Modal Buttons
    document
      .getElementById('confirm-delete-btn')
      ?.addEventListener('click', () => {
        if (this.onConfirmAction) {
          this.onConfirmAction();
        }
        this.closeAllModals();
      });
    document
      .getElementById('cancel-delete-btn')
      ?.addEventListener('click', () => {
        this.closeAllModals();
      });
  }

  attachDynamicEventListeners() {
    // Add announcement button
    document
      .getElementById('add-announcement-btn')
      ?.addEventListener('click', () => {
        this.openModal('add-announcement-modal');
      });
    // Add file button
    document.getElementById('add-file-btn')?.addEventListener('click', () => {
      this.openModal('add-file-modal');
    });

    // Card actions (delete, pin, like)
    document.querySelectorAll('.card').forEach(card => {
      card.addEventListener('click', e => {
        const target = e.target as HTMLElement;
        // FIX: Cast card to HTMLElement to access dataset property.
        const id = (card as HTMLElement).dataset.id;
        if (!id) return;

        if (target.closest('.delete-btn')) {
          if (card.classList.contains('announcement-card')) {
            this.showConfirmationModal(
              'هل أنت متأكد من حذف هذا التبليغ؟ لا يمكن التراجع عن هذا الإجراء.',
              () => this.deleteAnnouncement(id),
            );
          }
          if (card.classList.contains('file-card')) {
            this.showConfirmationModal(
              'هل أنت متأكد من حذف هذا الملف؟ لا يمكن التراجع عن هذا الإجراء.',
              () => this.deleteFile(id),
            );
          }
        }
        if (target.closest('.pin-btn')) this.togglePinAnnouncement(id);
        if (target.closest('.like-btn')) this.toggleLike(id);
      });
    });

    // Tool cards
    document.querySelectorAll('.tool-card').forEach(card => {
      card.addEventListener('click', () => {
        // FIX: Cast card to HTMLElement to access dataset property.
        const url = (card as HTMLElement).dataset.url;
        if (url) windowOpen(window, url, '_blank', 'noopener');
      });
    });

    // Rating stars
    document.getElementById('rating-stars')?.addEventListener('click', e => {
      const target = e.target as HTMLElement;
      // FIX: Cast event target to HTMLElement to use matches and dataset.
      if (target.matches('.fa-star')) {
        const value = Number(target.dataset.value);
        this.handleRating(value);
      }
    });
  }

  // --- Modal Logic ---
  openModal(id: string) {
    const modal = document.getElementById(id);
    if (modal) modal.style.display = 'flex';
  }

  closeModal(id: string) {
    const modal = document.getElementById(id);
    if (modal) modal.style.display = 'none';
  }

  closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(modal => {
      // FIX: Cast modal to HTMLElement to access style property.
      (modal as HTMLElement).style.display = 'none';
    });
    this.onConfirmAction = null; // Reset any pending confirmation
  }

  showConfirmationModal(message: string, onConfirm: () => void) {
    this.onConfirmAction = onConfirm;
    const messageEl = document.getElementById('confirmation-message');
    if (messageEl) {
      messageEl.textContent = message;
    }
    this.openModal('confirmation-modal');
  }

  openProfileModal() {
    if (!this.currentUser) return;
    // FIX: Cast elements to access their specific properties (value, src).
    (document.getElementById('profile-fullname') as HTMLInputElement).value =
      this.currentUser.fullName;
    (document.getElementById('profile-group') as HTMLInputElement).value =
      this.currentUser.group;
    (document.getElementById('profile-phone') as HTMLInputElement).value =
      this.currentUser.phone || '';
    (document.getElementById('profile-telegram') as HTMLInputElement).value =
      this.currentUser.telegram || '';
    (document.getElementById('modal-avatar') as HTMLImageElement).src =
      this.currentUser.avatar ||
      'https://i.ibb.co/6y1v1kP/avatar-placeholder.png';
    this.openModal('profile-modal');
  }

  handleProfileUpdate() {
    const data = {
      // FIX: Cast elements to HTMLInputElement to access value property.
      fullName: (
        document.getElementById('profile-fullname') as HTMLInputElement
      ).value,
      group: (document.getElementById('profile-group') as HTMLInputElement)
        .value,
      phone: (document.getElementById('profile-phone') as HTMLInputElement)
        .value,
      telegram: (
        document.getElementById('profile-telegram') as HTMLInputElement
      ).value,
    };
    this.updateProfile(data);
    this.closeModal('profile-modal');
  }

  handleAvatarChange(event: Event) {
    const target = event.target as HTMLInputElement;
    const file = target?.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = e => {
        const base64 = e.target?.result;
        if (typeof base64 === 'string') {
          // FIX: Cast element to HTMLImageElement to access src property.
          (
            document.getElementById('modal-avatar') as HTMLImageElement
          ).src = base64;
          this.updateProfile({ avatar: base64 });
        }
      };
      reader.readAsDataURL(file);
    }
  }

  handleAddAnnouncement() {
    if (this.currentUser?.role !== 'admin') return;
    // FIX: Cast to HTMLTextAreaElement to access value property.
    const text = (
      document.getElementById('announcement-text') as HTMLTextAreaElement
    ).value;
    if (text.trim()) {
      const newAnn: Announcement = {
        id: Date.now().toString(),
        text,
        author: this.currentUser!.fullName,
        authorUsername: this.currentUser!.username,
        timestamp: Date.now(),
        pinned: false,
        likes: [],
      };
      this.announcements.push(newAnn);
      this.saveToLocalStorage('announcements', this.announcements);
      this.renderAnnouncements();
      this.closeModal('add-announcement-modal');
      // FIX: Cast to HTMLFormElement to access reset method.
      (
        document.getElementById('add-announcement-form') as HTMLFormElement
      ).reset();
    }
  }

  handleAddFile() {
    if (this.currentUser?.role !== 'admin') return;
    // FIX: Cast to HTMLInputElement to access value property.
    const name = (document.getElementById('file-name') as HTMLInputElement)
      .value;
    const link = (document.getElementById('file-link') as HTMLInputElement)
      .value;

    if (name.trim() && link.trim()) {
      const newFile: File = {
        id: Date.now().toString(),
        name,
        link,
        author: this.currentUser!.fullName,
        timestamp: Date.now(),
      };
      this.files.push(newFile);
      this.saveToLocalStorage('files', this.files);
      this.renderFiles();
      this.closeModal('add-file-modal');
      // FIX: Cast to HTMLFormElement to access reset method.
      (document.getElementById('add-file-form') as HTMLFormElement).reset();
    }
  }

  // --- Action Handlers ---
  deleteAnnouncement(id: string) {
    this.announcements = this.announcements.filter(a => a.id !== id);
    this.saveToLocalStorage('announcements', this.announcements);
    this.renderAnnouncements();
  }

  deleteFile(id: string) {
    this.files = this.files.filter(f => f.id !== id);
    this.saveToLocalStorage('files', this.files);
    this.renderFiles();
  }

  togglePinAnnouncement(id: string) {
    const ann = this.announcements.find(a => a.id === id);
    if (ann) {
      ann.pinned = !ann.pinned;
      this.saveToLocalStorage('announcements', this.announcements);
      this.renderAnnouncements();
    }
  }

  toggleLike(annId: string) {
    if (!this.currentUser) return;
    const ann = this.announcements.find(a => a.id === annId);
    if (ann) {
      const userIndex = ann.likes.indexOf(this.currentUser!.username);
      if (userIndex > -1) {
        ann.likes.splice(userIndex, 1);
      } else {
        ann.likes.push(this.currentUser!.username);
      }
      this.saveToLocalStorage('announcements', this.announcements);
      // Quick update without full re-render
      const likeBtn = document.querySelector(
        `.like-btn[data-id="${annId}"]`,
      );
      if (likeBtn) {
        likeBtn.classList.toggle('liked', userIndex === -1);
        likeBtn.innerHTML = `<i class="fa-solid fa-heart"></i> ${ann.likes.length}`;
      }
    }
  }

  handleRating(value: number) {
    if (!this.currentUser) return;
    let userRating = this.ratings.find(
      r => r.username === this.currentUser!.username,
    );
    if (userRating) {
      userRating.rating = value;
    } else {
      this.ratings.push({
        username: this.currentUser!.username,
        rating: value,
      });
    }
    this.saveToLocalStorage('ratings', this.ratings);
    this.updateStars(value);
    const thanksMsg = document.getElementById('rating-thanks');
    if (thanksMsg) thanksMsg.style.display = 'block';
    this.renderRatingsSummary();
  }

  // --- UI Helpers ---
  refreshCurrentView() {
    // Reload data from storage first to get latest updates
    this.loadFromLocalStorage();
    
    switch (this.currentView) {
      case 'announcements':
        this.renderAnnouncements();
        break;
      case 'files':
        this.renderFiles();
        break;
      case 'tools':
        this.renderTools();
        break;
      case 'rate':
        this.renderRateApp();
        break;
      case 'register':
        this.renderStudentRegister();
        break;
    }
    this.showToast('تم تحديث المحتوى', 'fa-solid fa-sync-alt');
  }

  updateActiveNav(view: string) {
    this.currentView = view;
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === view);
    });
  }

  updateStars(value: number) {
    document.querySelectorAll('#rating-stars .fa-star').forEach(star => {
      // FIX: Cast star to HTMLElement to access dataset property.
      const starValue = Number((star as HTMLElement).dataset.value);
      star.classList.toggle('selected', starValue <= value);
    });
  }

  renderRatingsSummary() {
    const summaryEl = document.getElementById('ratings-summary');
    if (summaryEl && this.ratings.length > 0) {
      const totalRating = this.ratings.reduce((sum, r) => sum + r.rating, 0);
      const average = (totalRating / this.ratings.length).toFixed(1);
      summaryEl.innerHTML = `<p>المتوسط العام للتقييم: ${average} / 5 (من ${this.ratings.length} تقييم)</p>`;
    }
  }

  showToast(message: string, iconClass = 'fa-solid fa-circle-check') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<i class="${iconClass}"></i> <span>${message}</span>`;

    container.appendChild(toast);

    // Remove the toast after the animation ends (5 seconds total)
    setTimeout(() => {
      toast.remove();
    }, 5000);
  }
}

// Start the app
new Dof3tnaApp();