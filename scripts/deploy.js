#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { build } = require('./build');
const { Command } = require('commander');
const { Mwn } = require('mwn');
const simpleGit = require('simple-git');

const TARGETS = {
    // Mapping of repository paths to unprefixed page names
    'src/afch.js': 'afchelper.js',
    'build/afch.css': 'afchelper.css',
    'node_modules/hogan.js/build/gh-pages/builds/2.0.0/hogan-2.0.0.js': 'afchelper-hogan.js',
    'src/js/core.js': 'afchelper-core.js',
    'src/js/core-utils.js': 'afchelper-core-utils.js',
    'src/js/wikitext-utils.js': 'afchelper-wikitext-utils.js',
    'src/js/page.js': 'afchelper-page.js',
    'src/js/api-actions.js': 'afchelper-api-actions.js',
    'src/js/preferences.js': 'afchelper-preferences.js',
    'src/js/submission.js': 'afchelper-submission.js',
    'src/js/mos-order-position-finder.js': 'afchelper-mos-order-position-finder.js',
    'src/js/submission-text.js': 'afchelper-submission-text.js',
    'src/js/submission-warnings.js': 'afchelper-submission-warnings.js',
    'src/js/submission-actions.js': 'afchelper-submission-actions.js',
    'src/js/submission-forms.js': 'afchelper-submission-forms.js',
    'src/js/submission-panel.js': 'afchelper-submission-panel.js',
    'src/templates/tpl-preferences.html': 'afchelper-tpl-preferences.js',
    'src/templates/tpl-submissions.html': 'afchelper-tpl-submissions.js',
};

function readCredentialsFromFile() {
    const filePath = path.join(__dirname, 'credentials.json');
    if (fs.existsSync(filePath)) {
        try {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        } catch (e) {
            exit('Failed to parse scripts/credentials.json: ' + e);
        }
    }
    return {};
}

function readCredentialsFromEnv() {
    const creds = {};
    if (process.env.API_URL) creds.site = process.env.API_URL;
    if (process.env.USERNAME) creds.username = process.env.USERNAME;
    if (process.env.PASSWORD) creds.password = process.env.PASSWORD;
    if (process.env.ACCESS_TOKEN) creds.accessToken = process.env.ACCESS_TOKEN;
    return creds;
}

function exit(msg) {
    console.error('ERROR: ' + msg);
    process.exit(1);
}

function resolveApiUrl(site) {
    if (site === 'enwiki') return 'https://en.wikipedia.org/w/api.php';
    if (site === 'testwiki') return 'https://test.wikipedia.org/w/api.php';
    if (/^https?:\/\//.test(site) && site.endsWith('api.php')) return site;
    return null;
}

(async () => {
    const program = new Command();
    program
        .option('-s, --site <url>', 'enwiki, testwiki, or a full wiki API endpoint')
        .option('-u, --username <username>', 'Wiki login username')
        .option('-p, --password <password>', 'Wiki login password')
        .option('-a, --accessToken <token>', 'OAuth2 access token (in place of username and password)')
        .option('-b, --base <base>', 'Base page name', 'MediaWiki:Gadget-')
        .allowUnknownOption(false)
        .parse(process.argv);

    // Merge CLI > env vars > credentials.json
    const conf = {
        ...readCredentialsFromFile(),
        ...readCredentialsFromEnv(),
        ...program.opts()
    }

    const apiUrl = resolveApiUrl(conf.site);
    if (!apiUrl) {
        exit('Missing or invalid --site! Pass enwiki, testwiki, or a full MediaWiki API URL, eg. https://en.wikipedia.org/w/api.php');
    }
    if ((!conf.username || !conf.password) && !conf.accessToken) {
        exit(`Incomplete login credentials: please provide either --accessToken or --username and --password. Or set them in scripts/credentials.json`);
    }

    await build();

    // Git info
    const git = simpleGit();
    const branch = (await git.branch()).current;
    const sha1 = (await git.revparse(['HEAD']));
    const hostname = new URL(apiUrl).hostname;
    const isMainGadget = (hostname === 'en.wikipedia.org') && (conf.base === 'MediaWiki:Gadget-');

    console.log(`Deploying to ${hostname} with base ${conf.base} ...`);

    // Login
    let bot;
    try {
        bot = await Mwn.init({
            apiUrl,
            username: conf.username,
            password: conf.password,
            OAuth2AccessToken: conf.accessToken,
            userAgent: 'https://github.com/wikimedia-gadgets/afc-helper deploy.js (mwn)',
            defaultParams: {
                assert: 'user',
                maxlag: 1000000,
            }
        });
    } catch (e) {
        exit('Login failed: ', e);
    }

    for (const [fileName, pageName] of Object.entries(TARGETS)) {
        const filePath = path.join(__dirname, '..', fileName);
        const pageTitle = conf.base + pageName;

        let content = fs.readFileSync(filePath, 'utf8');
        content = content.replace(/MediaWiki:Gadget-/g, conf.base);
        if (isMainGadget) {
            content = content.replace('AFCH.consts.beta = true;', 'AFCH.consts.beta = false;');
        }
        const editSummary = `Updating AFCH: ${branch} @ ${sha1.slice(0, 6)}`

        console.log(`Deploying ${fileName} to ${pageTitle} ...`);
        const saveResponse = await bot.save(pageTitle, content, editSummary);
        if (saveResponse.nochange) {
            console.log(`\tNo change from edit`);
        } else {
            console.log(`\tSaved ${pageTitle}`);
        }
    }

    console.log(`AFCH uploaded to ${hostname} successfully!`);
})();
