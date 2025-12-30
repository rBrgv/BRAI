#!/bin/bash

# Script to push to GitHub using Personal Access Token
# Usage: ./push-to-github.sh

echo "🚀 Pushing to GitHub..."
echo ""

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: Not in project root directory"
    exit 1
fi

# Set remote to HTTPS
echo "📡 Setting remote URL..."
git remote set-url origin https://github.com/rBrgv/BRAI.git

# Check if there are commits to push
if git diff --quiet HEAD origin/main 2>/dev/null && [ -z "$(git log origin/main..main 2>/dev/null)" ]; then
    echo "✅ Everything is already pushed!"
    exit 0
fi

echo ""
echo "📤 Pushing to GitHub..."
echo "💡 If prompted for credentials:"
echo "   Username: rBrgv"
echo "   Password: Use your GitHub Personal Access Token (not your password)"
echo ""

git push -u origin main

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Successfully pushed to GitHub!"
    echo "🌐 Repository: https://github.com/rBrgv/BRAI"
else
    echo ""
    echo "❌ Push failed. Try one of these:"
    echo "   1. Use Personal Access Token: https://github.com/settings/tokens"
    echo "   2. Use GitHub Desktop: https://desktop.github.com/"
    echo "   3. Use GitHub CLI: brew install gh && gh auth login"
fi

