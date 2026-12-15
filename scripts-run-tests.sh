#!/bin/bash
set -e
cd /root/crediq
CI=true node node_modules/vitest/vitest.mjs run "$@"
