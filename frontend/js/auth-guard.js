async function requireAuth() {

  const loginUrl = "../login.html";
  const redirectToLogin = () => window.location.replace(loginUrl);
  const client = window.sb;

  if (!client?.auth) {
    redirectToLogin();
    return null;
  }

  try {
    const {
      data: { session },
      error: sessionError
    } = await client.auth.getSession();

    if (sessionError || !session) {
      redirectToLogin();
      return null;
    }

    const {
      data: { user },
      error: userError
    } = await client.auth.getUser();

    if (userError || !user) {
      redirectToLogin();
      return null;
    }

    return user;
  } catch {
    redirectToLogin();
    return null;
  }

window.studentFlowAuth = requireAuth();
}