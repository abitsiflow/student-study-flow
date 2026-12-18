async function requireAuth() {
  const loginUrl = "../login.html";
  const redirectToLogin = () => window.location.replace(loginUrl);
  const client = window.sb;

  if (!client?.auth) {
    redirectToLogin();
    return null;
  }

  try {
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    const session = sessionData?.session;

    if (sessionError || !session) {
      redirectToLogin();
      return null;
    }

    const { data: userData, error: userError } = await client.auth.getUser();
    const user = userData?.user;

    if (userError || !user) {
      redirectToLogin();
      return null;
    }

    return user;
  } catch {
    redirectToLogin();
    return null;
  }
}

window.studentFlowAuth = requireAuth();
