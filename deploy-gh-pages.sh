#!/bin/bash
set -e


echo "building"
node ./scripts/generate-search-data.js

./node_modules/.bin/fis3 release gh-pages -c

# Monaco 0.57 的 AMD 模块通过相对路径加载，必须随发布产物完整输出。
node ./scripts/validate-monaco-sdk.js gh-pages/n/monaco-editor/min/vs

# 拷贝一份兼容之前的访问路径
cp -r gh-pages/zh-CN/docs/* gh-pages/docs/

cp ./packages/amis/schema.json ./gh-pages

cp -r mock gh-pages/

tar -zcvf sdk.tar.gz packages/amis/sdk

mv sdk.tar.gz gh-pages/

# 加这个 github page 就不会忽略下划线开头的文件
touch gh-pages/.nojekyll
