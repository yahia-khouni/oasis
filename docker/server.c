/* Oasis: a tiny static HTTP server for the dRAMe challenge.
 * No libc: raw Linux syscalls (x86_64 and aarch64). The whole site is embedded in the binary
 * (gzip'd, see pack.sh / assets.S), so the image is this one file.
 * GET and HEAD, "/" -> /index.html, Content-Type, Content-Length, Content-Encoding: gzip.
 * One forked child per connection, so a slow or idle client never blocks the others.
 * Licence: MIT (Team Cods). */

typedef unsigned long u64;
typedef struct { const char *path; const char *data; u64 len; const char *type; } asset;
extern const asset assets[];
extern const u64 n_assets;

#if defined(__x86_64__)
enum { S_read = 0, S_write = 1, S_close = 3, S_sigaction = 13, S_socket = 41, S_accept = 43, S_bind = 49, S_listen = 50, S_setsockopt = 54, S_clone = 56, S_exit = 60 };
static long sc5(long n, long a, long b, long c, long d, long e) {
  long r; register long r10 __asm__("r10") = d; register long r8 __asm__("r8") = e;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c), "r"(r10), "r"(r8) : "rcx", "r11", "memory");
  return r;
}
#elif defined(__aarch64__)
enum { S_read = 63, S_write = 64, S_close = 57, S_sigaction = 134, S_socket = 198, S_accept = 202, S_bind = 200, S_listen = 201, S_setsockopt = 208, S_clone = 220, S_exit = 93 };
static long sc5(long n, long a, long b, long c, long d, long e) {
  register long x8 __asm__("x8") = n, x0 __asm__("x0") = a, x1 __asm__("x1") = b, x2 __asm__("x2") = c, x3 __asm__("x3") = d, x4 __asm__("x4") = e;
  __asm__ volatile("svc 0" : "+r"(x0) : "r"(x8), "r"(x1), "r"(x2), "r"(x3), "r"(x4) : "memory");
  return x0;
}
#else
#error "x86_64 or aarch64 only"
#endif

#define sc(n, a, b, c, d) sc5(n, a, b, c, d, 0)
static void out(int fd, const char *p, long n) { while (n > 0) { long w = sc(S_write, fd, (long)p, n, 0); if (w <= 0) return; p += w; n -= w; } }
static long slen(const char *s) { long n = 0; while (s[n]) n++; return n; }
static char *cat(char *d, const char *s) { while (*s) *d++ = *s++; return d; }
static void bye(int sig) { (void)sig; sc(S_exit, 0, 0, 0, 0); }

static void serve(int fd) {
  static char req[2048], hdr[256];
  long n = sc(S_read, fd, (long)req, sizeof req - 1, 0);
  if (n < 5) return;
  req[n] = 0;
  int head = req[0] == 'H';
  char *p = req; while (*p && *p != ' ') p++;
  if (*p) p++;
  char *e = p; while (*e && *e != ' ' && *e != '?' && *e != '#' && *e != '\r') e++;
  *e = 0;
  if (p[0] == '/' && p[1] == 0) p = "/index.html";
  const asset *a = 0;
  for (u64 i = 0; i < n_assets; i++) {
    const char *x = assets[i].path, *y = p;
    while (*x && *x == *y) x++, y++;
    if (!*x && !*y) { a = &assets[i]; break; }
  }
  if (!a) { const char *nf = "HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nNot found"; out(fd, nf, head ? slen(nf) - 9 : slen(nf)); return; }
  char num[24], *q = num + 23; *q = 0; u64 v = a->len; do *--q = '0' + v % 10, v /= 10; while (v);
  char *h = cat(hdr, "HTTP/1.1 200 OK\r\nContent-Type: ");
  h = cat(h, a->type); h = cat(h, "\r\nContent-Encoding: gzip\r\nContent-Length: "); h = cat(h, q);
  h = cat(h, "\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n");
  out(fd, hdr, h - hdr);
  if (!head) out(fd, a->data, a->len);
}

/* the compiler may emit these for struct copies */
void *memset(void *d, int c, u64 n) { char *p = d; while (n--) *p++ = (char)c; return d; }
void *memcpy(void *d, const void *s, u64 n) { char *p = d; const char *q = s; while (n--) *p++ = *q++; return d; }

#if defined(__x86_64__)
__attribute__((used, force_align_arg_pointer))
#else
__attribute__((used))
#endif
void _start(void) {
  long act[4] = { 1 /* SIG_IGN */, 0, 0, 0 };
  sc(S_sigaction, 17 /* SIGCHLD: no zombies */, (long)act, 0, 8);
  act[0] = (long)bye;
#if defined(__x86_64__)
  act[1] = 0x04000000; act[2] = (long)bye; /* x86_64 needs SA_RESTORER; bye() never returns */
#endif
  sc(S_sigaction, 15 /* SIGTERM: docker stop */, (long)act, 0, 8);
  sc(S_sigaction, 2 /* SIGINT: Ctrl+C */, (long)act, 0, 8);
  int s = sc(S_socket, 2 /* AF_INET */, 1 /* SOCK_STREAM */, 0, 0);
  int one = 1;
  sc5(S_setsockopt, s, 1 /* SOL_SOCKET */, 2 /* SO_REUSEADDR */, (long)&one, 4);
  /* sockaddr_in: AF_INET, port 80 (big-endian), 0.0.0.0 */
  unsigned char sa[16] = { 2, 0, 0, 80 };
  if (sc(S_bind, s, (long)sa, 16, 0) < 0) sc(S_exit, 1, 0, 0, 0);
  sc(S_listen, s, 64, 0, 0);
  for (;;) {
    int c = sc(S_accept, s, 0, 0, 0);
    if (c < 0) continue;
    if (sc(S_clone, 17 /* SIGCHLD */, 0, 0, 0) == 0) { serve(c); sc(S_close, c, 0, 0, 0); sc(S_exit, 0, 0, 0, 0); }
    sc(S_close, c, 0, 0, 0);
  }
}
