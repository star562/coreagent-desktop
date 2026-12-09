#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <mach-o/dyld.h>

int main(int argc, char **argv) {
  char executable[PATH_MAX];
  uint32_t size = (uint32_t)sizeof(executable);
  if (_NSGetExecutablePath(executable, &size) != 0) {
    const char *self = argv[0];
    const char *slash = strrchr(self, '/');
    if (slash == NULL) {
      fprintf(stderr, "CoreAgent npm compatibility launcher requires an absolute path\n");
      return 127;
    }
    size_t length = (size_t)(slash - self);
    if (length >= sizeof(executable)) {
      return 127;
    }
    memcpy(executable, self, length);
    executable[length] = '\0';
  }
  char resolved[PATH_MAX];
  if (realpath(executable, resolved) != NULL) {
    snprintf(executable, sizeof(executable), "%s", resolved);
  }
  char *slash = strrchr(executable, '/');
  if (slash == NULL) {
    return 127;
  }
  *slash = '\0';

  char node[PATH_MAX];
  char script[PATH_MAX];
  snprintf(node, sizeof(node), "%s/node", executable);
  snprintf(script, sizeof(script), "%s/npm.mjs", executable);

  char **next = calloc((size_t)argc + 2, sizeof(char *));
  if (next == NULL) {
    return 127;
  }
  next[0] = node;
  next[1] = script;
  for (int index = 1; index < argc; index += 1) {
    next[index + 1] = argv[index];
  }
  execv(node, next);
  perror("CoreAgent npm compatibility launcher");
  return 127;
}
