using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Reflection;
using System.Diagnostics;
using System.Text.Json;

internal static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        using var window = new ReviewWindow(args);
        Application.Run(window);
        return window.ExitCode;
    }
}

sealed class ReviewWindow : Form
{
    const string Origin = "https://mcp-delta.invalid/";
    const string Repository = "https://github.com/Alkaid02ww/mcp-delta";
    readonly WebView2 view = new() { Dock = DockStyle.Fill };
    readonly bool test;
    readonly string[] files;
    public int ExitCode { get; private set; }

    public ReviewWindow(string[] args)
    {
        test = args is ["--self-test"];
        files = test ? [] : args;
        Text = "MCP Delta";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(720, 560);
        var area = Screen.PrimaryScreen!.WorkingArea;
        Size = new Size(Math.Min(1376, area.Width), Math.Min(1000, area.Height));
        if (test) { Opacity = 0; ShowInTaskbar = false; ExitCode = 1; }
        Controls.Add(view);
        Shown += Initialize;
    }

    static Stream Resource(string name) =>
        Assembly.GetExecutingAssembly().GetManifestResourceStream(name) ??
            throw new InvalidOperationException("Missing application asset.");

    async void Initialize(object? sender, EventArgs e)
    {
        try
        {
            var profile = Path.Combine(Environment.GetFolderPath(
                Environment.SpecialFolder.LocalApplicationData), "MCP Delta", "WebView2");
            view.CreationProperties = new CoreWebView2CreationProperties {
                UserDataFolder = profile, IsInPrivateModeEnabled = true
            };
            await view.EnsureCoreWebView2Async();
            var web = view.CoreWebView2;
            web.Settings.AreHostObjectsAllowed = false;
            web.Settings.IsPasswordAutosaveEnabled = false;
            web.Settings.IsGeneralAutofillEnabled = false;
            web.Settings.AreDevToolsEnabled = false;
            web.Settings.IsStatusBarEnabled = false;
            web.Settings.AreBrowserAcceleratorKeysEnabled = false;
            web.NavigationStarting += (_, nav) => nav.Cancel = nav.Uri != Origin;
            web.NewWindowRequested += (_, request) =>
            {
                request.Handled = true;
                if (request.IsUserInitiated && (request.Uri == Repository || request.Uri == Repository + "#cli"))
                    Process.Start(new ProcessStartInfo(request.Uri) { UseShellExecute = true });
            };
            web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All,
                CoreWebView2WebResourceRequestSourceKinds.All);
            web.WebResourceRequested += (_, req) =>
            {
                if (req.Request.Uri.StartsWith("blob:" + Origin, StringComparison.Ordinal)) return;
                bool app = req.Request.Uri == Origin;
                req.Response = web.Environment.CreateWebResourceResponse(
                    app ? Resource("app.html") : Stream.Null, app ? 200 : 404, app ? "OK" : "Not Found",
                    "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
            };
            web.DownloadStarting += SaveDownload;
            var ready = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            web.NavigationCompleted += (_, nav) => ready.TrySetResult(nav.IsSuccess);
            web.Navigate(Origin);
            if (!await ready.Task.WaitAsync(TimeSpan.FromSeconds(25)))
                throw new InvalidOperationException("Unable to load embedded review.");
            if (test)
            {
                var result = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                web.WebMessageReceived += (_, msg) =>
                    result.TrySetResult(msg.Source == Origin && msg.WebMessageAsJson == "true");
                web.PostWebMessageAsString("self-test");
                ExitCode = await result.Task.WaitAsync(TimeSpan.FromSeconds(10)) ? 0 : 3;
                Close();
                return;
            }
            if (files.Length > 0) await OpenFiles(web);
        }
        catch (Exception ex)
        {
            ExitCode = 2;
            if (!test && !IsDisposed)
                MessageBox.Show(this, ex is WebView2RuntimeNotFoundException
                    ? "Install Microsoft Edge WebView2 Runtime or use the offline HTML edition.\n请安装 WebView2 运行时，或使用离线 HTML 版。"
                    : "MCP Delta could not start. Try the offline HTML edition.\n程序未能启动，请尝试离线 HTML 版。",
                    Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            if (!IsDisposed) Close();
        }
    }
    async Task OpenFiles(CoreWebView2 web)
    {
        try
        {
            if (files.Length > 2) throw new IOException();
            var inputs = new List<object>();
            foreach (var file in files)
            {
                var path = Path.GetFullPath(file);
                if (path.StartsWith(@"\\") || Path.GetExtension(path).ToLowerInvariant() is not
                    (".json" or ".jsonc" or ".toml" or ".txt")) throw new IOException();
                using var input = File.OpenRead(path);
                if (input.Length > 1024 * 1024) throw new IOException();
                using var reader = new StreamReader(input);
                inputs.Add(new { name = Path.GetFileName(path), text = await reader.ReadToEndAsync() });
            }
            web.PostWebMessageAsJson(JsonSerializer.Serialize(inputs));
        }
        catch (Exception ex) when (ex is IOException or ArgumentException or UnauthorizedAccessException)
        {
            MessageBox.Show(this, "Choose one or two local JSON, JSONC or TOML files up to 1 MiB each.\n请选择一或两份本地配置文件，每份不超过 1 MiB。", Text);
        }
    }

    void SaveDownload(object? sender, CoreWebView2DownloadStartingEventArgs e)
    {
        var pending = e.GetDeferral();
        e.Handled = true;
        BeginInvoke(() => {
            try
            {
                var name = Path.GetFileName(e.ResultFilePath);
                if (!e.DownloadOperation.Uri.StartsWith("blob:" + Origin, StringComparison.Ordinal) ||
                    Path.GetExtension(name) is not (".json" or ".jsonc" or ".md" or ".toml"))
                { e.Cancel = true; return; }
                using var dialog = new SaveFileDialog { FileName = name, OverwritePrompt = true };
                if (dialog.ShowDialog(this) == DialogResult.OK) e.ResultFilePath = dialog.FileName;
                else e.Cancel = true;
            }
            finally { pending.Complete(); }
        });
    }

    protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
    {
        if (keyData != Keys.F1) return base.ProcessCmdKey(ref msg, keyData);
        using var panel = new Form { Text = "MCP Delta · Licenses", Size = new Size(800,600),
            StartPosition = FormStartPosition.CenterParent };
        var text = new TextBox { Multiline = true, Dock = DockStyle.Fill, ScrollBars = ScrollBars.Vertical, ReadOnly = true };
        foreach (var id in new[] { "WebView2.LICENSE", "WebView2.NOTICE", "dotnet.LICENSE", "dotnet.NOTICE" })
        {
            using var reader = new StreamReader(Resource(id));
            text.AppendText(id + "\r\n" + reader.ReadToEnd() + "\r\n");
        }
        panel.Controls.Add(text);
        panel.ShowDialog(this);
        return true;
    }
}
